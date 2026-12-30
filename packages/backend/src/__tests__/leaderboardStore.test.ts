import { Timestamp } from 'firebase-admin/firestore'
import { describe, expect, it } from 'vitest'
import { createFirestoreLeaderboardStore, RecordOutOfBoundsError } from '../leaderboardStore.js'

type DocData = Record<string, unknown>

function createFakeFirestore(seed: { board?: DocData; profile?: DocData; bounds?: DocData } = {}) {
  const docs = new Map<string, DocData>()
  if (seed.board) docs.set('leaderboard/user-123', seed.board)
  if (seed.profile) docs.set('users/u_user-123', seed.profile)
  if (seed.bounds) docs.set('leaderboard_bounds/user-123', seed.bounds)

  const writes: Array<{ path: string; data: DocData }> = []
  const deletes: string[] = []

  const db = {
    collection(name: string) {
      return {
        doc(id: string) {
          const path = `${name}/${id}`
          return {
            path,
            async get() {
              const data = docs.get(path)
              return { exists: Boolean(data), data: () => data }
            },
            async delete() {
              docs.delete(path)
              deletes.push(path)
            },
          }
        },
      }
    },
    async runTransaction<T>(
      fn: (tx: {
        get: (ref: { path: string }) => Promise<{ exists: boolean; data: () => DocData | undefined }>
        set: (ref: { path: string }, data: DocData) => void
        delete: (ref: { path: string }) => void
      }) => Promise<T>,
    ) {
      return fn({
        async get(ref) {
          const data = docs.get(ref.path)
          return { exists: Boolean(data), data: () => data }
        },
        set(ref, data) {
          docs.set(ref.path, data)
          writes.push({ path: ref.path, data })
        },
        delete(ref) {
          docs.delete(ref.path)
          deletes.push(ref.path)
        },
      })
    },
  }

  return { db, docs, writes, deletes }
}

describe('createFirestoreLeaderboardStore', () => {
  it('writes a derived leaderboard document in a transaction', async () => {
    const fake = createFakeFirestore()
    const store = createFirestoreLeaderboardStore(fake.db as never)

    const entry = await store.upsertMe('user-123', {
      username: 'Ada',
      avatar: '/avatars/flat-crane.webp',
      isGuest: false,
      record: { win: 2, loss: 1, draw: 0, coins: 600 },
    })

    expect(entry).toMatchObject({
      uid: 'user-123',
      totalGames: 3,
      hasGames: true,
      meetsMinGames: false,
    })
    expect(fake.writes).toHaveLength(2)
    expect(fake.writes[0]?.path).toBe('leaderboard/user-123')
    expect(fake.writes[0]?.data).toMatchObject({
      uid: 'user-123',
      username: 'Ada',
      totalGames: 3,
      winRate: (2 / 3) * 100,
      hasGames: true,
      meetsMinGames: false,
      record: { win: 2, loss: 1, draw: 0, coins: 600 },
    })
    expect(fake.writes[0]?.data.lastUpdated).toBeInstanceOf(Timestamp)
    expect(fake.writes[1]?.path).toBe('leaderboard_bounds/user-123')
    expect(fake.writes[1]?.data).toMatchObject({
      uid: 'user-123',
      record: { win: 2, loss: 1, draw: 0, coins: 600 },
    })
  })

  it('reads the private profile when deciding whether a jump is a backfill', async () => {
    const fake = createFakeFirestore({
      board: {
        record: { win: 10, loss: 8, draw: 2, coins: 1000 },
      },
      profile: {
        record: { win: 400, loss: 200, draw: 20, coins: 49_500 },
        designs: { unlocked: ['a', 'b', 'c', 'd'] },
      },
    })
    const store = createFirestoreLeaderboardStore(fake.db as never)

    await expect(
      store.upsertMe('user-123', {
        username: 'Ada',
        avatar: '/avatars/flat-crane.webp',
        isGuest: false,
        record: { win: 10_000, loss: 0, draw: 0, coins: 1000 },
      }),
    ).rejects.toBeInstanceOf(RecordOutOfBoundsError)

    const synced = await store.upsertMe('user-123', {
      username: 'Ada',
      avatar: '/avatars/flat-crane.webp',
      isGuest: false,
      record: { win: 400, loss: 200, draw: 20, coins: 50_000 },
    })
    expect(synced.totalGames).toBe(620)
  })

  it('deletes leaderboard/{uid} and ignores a missing document', async () => {
    const fake = createFakeFirestore({
      board: { record: { win: 1, loss: 0, draw: 0, coins: 500 } },
    })
    const store = createFirestoreLeaderboardStore(fake.db as never)

    await store.deleteMe('user-123')
    await store.deleteMe('user-123')

    expect(fake.deletes).toEqual(['leaderboard/user-123', 'leaderboard/user-123'])
    expect(fake.docs.has('leaderboard/user-123')).toBe(false)
    expect(fake.docs.get('leaderboard_bounds/user-123')?.record).toEqual({
      win: 1,
      loss: 0,
      draw: 0,
      coins: 500,
    })
  })

  it('snapshots a pre-existing public row into bounds before delete', async () => {
    const fake = createFakeFirestore({
      board: { record: { win: 0, loss: 100, draw: 0, coins: 500 } },
      profile: { record: { win: 0, loss: 0, draw: 0, coins: 500 } },
    })
    const store = createFirestoreLeaderboardStore(fake.db as never)

    await store.deleteMe('user-123')

    expect(fake.docs.has('leaderboard/user-123')).toBe(false)
    expect(fake.docs.get('leaderboard_bounds/user-123')?.record).toEqual({
      win: 0,
      loss: 100,
      draw: 0,
      coins: 500,
    })

    await expect(
      store.upsertMe('user-123', {
        username: 'Ada',
        avatar: '/avatars/flat-crane.webp',
        isGuest: false,
        record: { win: 500, loss: 0, draw: 0, coins: 500 },
      }),
    ).rejects.toBeInstanceOf(RecordOutOfBoundsError)
  })

  it('rejects a rewrite after delete when the retained bounds still include losses', async () => {
    const fake = createFakeFirestore({
      profile: { record: { win: 0, loss: 0, draw: 0, coins: 500 } },
    })
    const store = createFirestoreLeaderboardStore(fake.db as never)

    await store.upsertMe('user-123', {
      username: 'Ada',
      avatar: '/avatars/flat-crane.webp',
      isGuest: false,
      record: { win: 0, loss: 100, draw: 0, coins: 500 },
    })
    await store.deleteMe('user-123')

    expect(fake.docs.has('leaderboard/user-123')).toBe(false)
    expect(fake.docs.get('leaderboard_bounds/user-123')?.record).toEqual({
      win: 0,
      loss: 100,
      draw: 0,
      coins: 500,
    })

    await expect(
      store.upsertMe('user-123', {
        username: 'Ada',
        avatar: '/avatars/flat-crane.webp',
        isGuest: false,
        record: { win: 500, loss: 0, draw: 0, coins: 500 },
      }),
    ).rejects.toBeInstanceOf(RecordOutOfBoundsError)
  })
})
