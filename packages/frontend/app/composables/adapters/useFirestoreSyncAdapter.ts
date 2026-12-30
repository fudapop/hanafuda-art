import { getAuth } from 'firebase/auth'
import {
  deleteField,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
  Timestamp,
} from 'firebase/firestore'
import type { SyncAdapter, PlayerProfile } from '~~/types/profile'
import { buildLeaderboardEntry } from '~/utils/leaderboard'
import { publishMyLeaderboard } from '~/utils/leaderboardApi'
import { normalizeProfileAvatar, sanitizeFirestoreData } from '~/utils/profile'
import { preserveLocalEmail } from '~/utils/sync'

/**
 * @fileoverview Firestore sync adapter for remote profile storage.
 *
 * Private data lives at `users/u_{uid}` and is readable only by that user.
 * After that write succeeds, the public ranking row is published through
 * `PUT /api/leaderboard/me` so Rankings and multiplayer can show a name,
 * avatar, and record without reading email. Leaderboard reads stay on Firestore.
 */
export function useFirestoreSyncAdapter(): SyncAdapter {
  const db = getFirestore()

  return {
    name: 'firestore',

    async pull(uid: string): Promise<PlayerProfile | null> {
      try {
        const docRef = doc(db, 'users', `u_${uid}`)
        const snapshot = await getDoc(docRef)

        if (!snapshot.exists()) {
          return null
        }

        const data = snapshot.data()

        // Sanitize Firestore data (handles Timestamps, etc.)
        return await sanitizeFirestoreData(data, uid, '')
      } catch (error) {
        console.error('Firestore pull error:', error)
        throw error
      }
    },

    async push(profile: PlayerProfile): Promise<boolean> {
      profile = normalizeProfileAvatar(profile)
      try {
        const updatedAt =
          profile.lastUpdated instanceof Date ? profile.lastUpdated : new Date(profile.lastUpdated)
        const entry = buildLeaderboardEntry({ ...profile, lastUpdated: updatedAt })
        if (!entry) return false

        // Email stays in Firebase Auth and IndexedDB. deleteField() is required in this
        // same write so an older document that still has email passes the security rules.
        const firestoreData: Record<string, unknown> = {
          uid: profile.uid,
          email: deleteField(),
          avatar: profile.avatar,
          username: profile.username,
          record: profile.record,
          lastUpdated: Timestamp.fromDate(updatedAt),
          designs: {
            unlocked: profile.designs.unlocked,
            liked: profile.designs.liked,
          },
          settings: profile.settings,
          flags: profile.flags,
          stats: profile.stats,
        }

        // Only include isGuest if it's explicitly true
        if (profile.isGuest === true) {
          firestoreData.isGuest = true
        }

        // Bind this push to the signed-in account before any remote write.
        // The leaderboard API takes uid from the ID token, so a later account
        // switch must not publish this profile under the new session.
        if (getAuth().currentUser?.uid !== profile.uid) return false

        // Write the private profile first. The leaderboard API accepts a jump
        // that matches `users/u_{uid}`, which covers first publish and merges.
        await setDoc(doc(db, 'users', `u_${profile.uid}`), firestoreData, { merge: true })

        if (getAuth().currentUser?.uid !== profile.uid) return false

        const published = await publishMyLeaderboard(entry)
        if (published.ok) return true

        if (published.retryable) {
          console.warn('Leaderboard publish failed; will retry on the next sync:', published.error)
          return false
        }

        // The server rejected this snapshot (invalid payload, CORS, or bounds).
        // Local stats and the private profile stay saved. Retrying the same
        // body would loop, so treat the profile push as complete.
        console.warn('Leaderboard publish rejected:', published.status, published.error)
        return true
      } catch (error) {
        console.error('Firestore push error:', error)
        return false
      }
    },

    async isAvailable(): Promise<boolean> {
      try {
        // Simple check - can be enhanced with network detection
        return typeof window !== 'undefined' && navigator.onLine
      } catch {
        return false
      }
    },

    // Optional: Real-time sync via Firestore listeners
    subscribe(uid: string, callback: (profile: PlayerProfile) => void): () => void {
      const docRef = doc(db, 'users', `u_${uid}`)

      const unsubscribe = onSnapshot(
        docRef,
        async (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data()
            const profile = await sanitizeFirestoreData(data, uid, '')
            callback(profile)
          }
        },
        (error) => {
          console.error('Firestore subscription error:', error)
        },
      )

      return unsubscribe
    },

    // Custom conflict resolution for Firestore
    async resolve(local: PlayerProfile, remote: PlayerProfile): Promise<PlayerProfile> {
      local = normalizeProfileAvatar(local)
      remote = normalizeProfileAvatar(remote)
      // Firestore-specific resolution logic
      // For now, use LWW but this can be customized
      if (local.lastUpdated > remote.lastUpdated) {
        return local
      }

      if (remote.lastUpdated > local.lastUpdated) {
        // Remote user docs no longer carry email. Keep the address from this device.
        return preserveLocalEmail(local.email, remote)
      }

      // If timestamps are equal, merge intelligently
      return preserveLocalEmail(local.email, {
        ...remote,
        ...local,
        record: {
          coins: Math.max(local.record.coins, remote.record.coins),
          win: Math.max(local.record.win, remote.record.win),
          loss: Math.max(local.record.loss, remote.record.loss),
          draw: Math.max(local.record.draw, remote.record.draw),
        },
        designs: {
          unlocked: Array.from(new Set([...local.designs.unlocked, ...remote.designs.unlocked])),
          liked: Array.from(new Set([...local.designs.liked, ...remote.designs.liked])),
        },
        lastUpdated: new Date(), // New merge timestamp
      })
    },
  }
}
