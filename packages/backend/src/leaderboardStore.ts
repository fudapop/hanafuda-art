/**
 * @fileoverview Firestore persistence for public leaderboard rows.
 *
 * Writes run in a transaction over `leaderboard/{uid}`, `users/u_{uid}`, and
 * `leaderboard_bounds/{uid}` so derived fields, progression bounds, and
 * profile backfill stay consistent. The bounds document survives `DELETE`
 * so a player cannot erase losses by removing and republishing the public row.
 * `DELETE` copies the current public record into bounds first, including rows
 * that were written before this API existed.
 *
 * @example
 * ```ts
 * const store = getLeaderboardStore()
 * await store.upsertMe(uid, {
 *   username: 'Ada',
 *   avatar: '/avatars/flat-crane.webp',
 *   isGuest: false,
 *   record: { win: 2, loss: 1, draw: 0, coins: 600 },
 * })
 * await store.deleteMe(uid)
 * ```
 */

import { Timestamp, type Firestore } from 'firebase-admin/firestore'
import { getFirestore } from './firebase.js'
import {
  deriveLeaderboardStats,
  isAllowedRecordProgression,
  progressionBaseline,
  publicRecordFromProfile,
  readStoredRecord,
  type LeaderboardEntry,
  type LeaderboardRecord,
  type LeaderboardWriteInput,
  type UserProfileSnapshot,
} from './leaderboard.js'

/**
 * Thrown when a submitted record jumps past the per-sync caps and does not
 * match the private `users/u_{uid}` profile.
 *
 * Callers should map this to HTTP 409. It is not used for schema validation.
 */
export class RecordOutOfBoundsError extends Error {
  constructor() {
    super('record_out_of_bounds')
    this.name = 'RecordOutOfBoundsError'
  }
}

export type LeaderboardStore = {
  upsertMe(uid: string, input: LeaderboardWriteInput): Promise<LeaderboardEntry>
  deleteMe(uid: string): Promise<void>
}

/**
 * Builds the Firestore-backed leaderboard store.
 *
 * @param db - Admin Firestore client
 * @returns Store used by `/api/leaderboard` routes
 */
export function createFirestoreLeaderboardStore(db: Firestore): LeaderboardStore {
  return {
    async upsertMe(uid, input) {
      const boardRef = db.collection('leaderboard').doc(uid)
      const userRef = db.collection('users').doc(`u_${uid}`)
      const boundsRef = db.collection('leaderboard_bounds').doc(uid)

      return db.runTransaction(async (tx) => {
        const [boardSnap, userSnap, boundsSnap] = await Promise.all([
          tx.get(boardRef),
          tx.get(userRef),
          tx.get(boundsRef),
        ])
        const existing = boardSnap.exists ? readStoredRecord(boardSnap.data()?.record) : null
        const retained = boundsSnap.exists ? readStoredRecord(boundsSnap.data()?.record) : null
        const profile = userSnap.exists ? (userSnap.data() as UserProfileSnapshot) : null
        const profileRecord = publicRecordFromProfile(profile)
        const baseline = progressionBaseline(existing, retained, profileRecord)

        if (!isAllowedRecordProgression(input.record, baseline, profileRecord)) {
          throw new RecordOutOfBoundsError()
        }

        const lastUpdated = Timestamp.now()
        const derived = deriveLeaderboardStats(input.record)
        const entry: LeaderboardEntry = {
          uid,
          username: input.username,
          avatar: input.avatar,
          isGuest: input.isGuest,
          record: input.record,
          ...derived,
          lastUpdated: lastUpdated.toDate(),
        }

        tx.set(boardRef, {
          uid: entry.uid,
          username: entry.username,
          avatar: entry.avatar,
          isGuest: entry.isGuest,
          record: entry.record,
          totalGames: entry.totalGames,
          winRate: entry.winRate,
          hasGames: entry.hasGames,
          meetsMinGames: entry.meetsMinGames,
          lastUpdated,
        })
        tx.set(boundsRef, {
          uid,
          record: entry.record,
          lastUpdated,
        })

        return entry
      })
    },

    async deleteMe(uid) {
      const boardRef = db.collection('leaderboard').doc(uid)
      const boundsRef = db.collection('leaderboard_bounds').doc(uid)

      await db.runTransaction(async (tx) => {
        const boardSnap = await tx.get(boardRef)
        if (boardSnap.exists) {
          tx.set(boundsRef, {
            uid,
            record: readStoredRecord(boardSnap.data()?.record),
            lastUpdated: Timestamp.now(),
          })
        }
        tx.delete(boardRef)
      })
    },
  }
}

/**
 * Default store bound to the process Admin app.
 *
 * @param projectId - Google Cloud / Firebase project id
 * @returns Firestore leaderboard store
 */
export function getLeaderboardStore(projectId?: string): LeaderboardStore {
  return createFirestoreLeaderboardStore(getFirestore(projectId))
}

/**
 * In-memory store for unit tests. Applies the same bounds and derived fields.
 *
 * @returns Store plus the backing maps
 */
export function createMemoryLeaderboardStore(): LeaderboardStore & {
  entries: Map<string, LeaderboardEntry>
  profiles: Map<string, UserProfileSnapshot>
  bounds: Map<string, LeaderboardRecord>
} {
  const entries = new Map<string, LeaderboardEntry>()
  const profiles = new Map<string, UserProfileSnapshot>()
  const bounds = new Map<string, LeaderboardRecord>()

  return {
    entries,
    profiles,
    bounds,
    async upsertMe(uid, input) {
      const existing = entries.get(uid)?.record ?? null
      const retained = bounds.get(uid) ?? null
      const profileRecord = publicRecordFromProfile(profiles.get(uid) ?? null)
      const baseline = progressionBaseline(existing, retained, profileRecord)
      if (!isAllowedRecordProgression(input.record, baseline, profileRecord)) {
        throw new RecordOutOfBoundsError()
      }

      const derived = deriveLeaderboardStats(input.record)
      const entry: LeaderboardEntry = {
        uid,
        username: input.username,
        avatar: input.avatar,
        isGuest: input.isGuest,
        record: input.record,
        ...derived,
        lastUpdated: new Date(),
      }
      entries.set(uid, entry)
      bounds.set(uid, input.record)
      return entry
    },
    async deleteMe(uid) {
      const existing = entries.get(uid)
      if (existing) bounds.set(uid, existing.record)
      entries.delete(uid)
    },
  }
}

export type { LeaderboardRecord }
