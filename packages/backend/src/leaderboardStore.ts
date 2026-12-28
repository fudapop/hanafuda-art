/**
 * @fileoverview Firestore persistence for public leaderboard rows.
 *
 * Writes run in a transaction over `leaderboard/{uid}` and `users/u_{uid}` so
 * derived fields, progression bounds, and profile backfill stay consistent.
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

      return db.runTransaction(async (tx) => {
        const [boardSnap, userSnap] = await Promise.all([tx.get(boardRef), tx.get(userRef)])
        const existing = boardSnap.exists ? readStoredRecord(boardSnap.data()?.record) : null
        const profile = userSnap.exists ? (userSnap.data() as UserProfileSnapshot) : null
        const profileRecord = publicRecordFromProfile(profile)
        const baseline = progressionBaseline(existing, profileRecord)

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

        return entry
      })
    },

    async deleteMe(uid) {
      await db.collection('leaderboard').doc(uid).delete()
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
} {
  const entries = new Map<string, LeaderboardEntry>()
  const profiles = new Map<string, UserProfileSnapshot>()

  return {
    entries,
    profiles,
    async upsertMe(uid, input) {
      const existing = entries.get(uid)?.record ?? null
      const profileRecord = publicRecordFromProfile(profiles.get(uid) ?? null)
      const baseline = progressionBaseline(existing, profileRecord)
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
      return entry
    },
    async deleteMe(uid) {
      entries.delete(uid)
    },
  }
}

export type { LeaderboardRecord }
