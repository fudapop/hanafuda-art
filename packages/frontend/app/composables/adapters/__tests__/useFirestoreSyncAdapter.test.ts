import { beforeEach, describe, expect, it, vi } from 'vitest'

const setDoc = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
const publishMyLeaderboard = vi.hoisted(() => vi.fn())
const authState = vi.hoisted(() => ({ uid: 'user-1' as string | null }))

vi.mock('firebase/firestore', () => ({
  deleteField: vi.fn(() => ({ sentinel: 'delete' })),
  doc: vi.fn((_db: unknown, collection: string, id: string) => ({ collection, id })),
  getDoc: vi.fn(),
  getFirestore: vi.fn(() => ({ name: 'test-db' })),
  onSnapshot: vi.fn(),
  setDoc,
  Timestamp: { fromDate: (date: Date) => ({ toDate: () => date }) },
}))

vi.mock('~/utils/leaderboardApi', () => ({
  publishMyLeaderboard,
}))

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({
    currentUser: authState.uid ? { uid: authState.uid } : null,
  })),
}))

describe('useFirestoreSyncAdapter', () => {
  const oldAvatar =
    'https://ymoriyakbittfgocvxbw.supabase.co/storage/v1/object/public/static/avatars/flat-crane.webp'
  const avatar = 'https://assets.fudapop.com/avatars/flat-crane.webp'
  beforeEach(() => {
    authState.uid = 'user-1'
    setDoc.mockReset()
    setDoc.mockResolvedValue(undefined)
    publishMyLeaderboard.mockReset()
    publishMyLeaderboard.mockResolvedValue({ ok: true, status: 200 })
  })

  it('step 3: pull and subscription resolve saved avatars without writing or changing profile data', async () => {
    const { getDoc, onSnapshot } = await import('firebase/firestore')
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const saved = {
      ...(await createDefaultProfile(
        { uid: 'saved', lastUpdated: new Date('2025-01-01') },
        avatar,
      )),
      avatar: oldAvatar,
    }
    const snapshot = { exists: () => true, data: () => saved } as any
    vi.mocked(getDoc).mockResolvedValueOnce(snapshot)
    const adapter = useFirestoreSyncAdapter()
    expect(await adapter.pull(saved.uid)).toEqual({ ...saved, avatar })
    const callback = vi.fn()
    adapter.subscribe!(saved.uid, callback)
    const onValue = vi.mocked(onSnapshot).mock.calls.at(-1)![1] as (value: any) => Promise<void>
    await onValue(snapshot)
    expect(callback).toHaveBeenCalledExactlyOnceWith({ ...saved, avatar })
    expect(setDoc).not.toHaveBeenCalled()
    expect(publishMyLeaderboard).not.toHaveBeenCalled()
    expect(saved.avatar).toBe(oldAvatar)
  })

  it('step 3: writes the canonical private avatar, then publishes the same public avatar', async () => {
    const { createDefaultProfile, sanitizeProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const saved = {
      ...(await createDefaultProfile(
        { uid: 'saved', lastUpdated: new Date('2025-01-01') },
        avatar,
      )),
      avatar: oldAvatar,
    }
    authState.uid = saved.uid
    expect(await useFirestoreSyncAdapter().push(saved)).toBe(true)
    const privateData = setDoc.mock.calls[0]![1]
    const publicEntry = publishMyLeaderboard.mock.calls[0]![0]
    expect(privateData.avatar).toBe(sanitizeProfile(saved).avatar)
    expect(publicEntry.avatar).toBe(privateData.avatar)
    expect(privateData.avatar).toBe(avatar)
    expect(privateData.lastUpdated.toDate()).toEqual(saved.lastUpdated)
    expect(publicEntry.lastUpdated).toEqual(saved.lastUpdated)
    expect(privateData.record).toEqual(saved.record)
    expect(privateData.stats).toEqual(saved.stats)
    expect(privateData.designs).toEqual(saved.designs)
    expect(setDoc).toHaveBeenCalledOnce()
    expect(publishMyLeaderboard).toHaveBeenCalledOnce()
    expect(saved.avatar).toBe(oldAvatar)
  })

  it('keeps the local email when the remote profile is newer and has none', async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const local = await createDefaultProfile(
      {
        uid: 'user-1',
        email: 'local@test.com',
        username: 'LocalUser',
        lastUpdated: new Date('2025-01-01T00:00:00Z'),
      },
      '/avatars/flat-crane.webp',
    )
    const remote = {
      ...local,
      email: '',
      username: 'RemoteUser',
      lastUpdated: new Date('2025-01-02T00:00:00Z'),
    }

    const resolved = await useFirestoreSyncAdapter().resolve!(local, remote)

    expect(resolved.email).toBe('local@test.com')
    expect(resolved.username).toBe('RemoteUser')
  })

  it('writes the private profile, then publishes the leaderboard through the API', async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const profile = await createDefaultProfile(
      {
        uid: 'user-1',
        email: 'local@test.com',
        username: 'LocalUser',
        record: { coins: 100, win: 2, loss: 1, draw: 0 },
        lastUpdated: new Date('2025-01-01T00:00:00Z'),
      },
      '/avatars/flat-crane.webp',
    )

    const success = await useFirestoreSyncAdapter().push(profile)

    expect(success).toBe(true)
    expect(setDoc).toHaveBeenCalledOnce()
    expect(setDoc.mock.calls[0]?.[0]).toEqual({ collection: 'users', id: 'u_user-1' })
    expect(setDoc.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ uid: 'user-1' }))
    expect(setDoc.mock.calls[0]?.[2]).toEqual({ merge: true })
    expect(publishMyLeaderboard).toHaveBeenCalledWith(
      expect.objectContaining({ uid: 'user-1', hasGames: true }),
    )
  })

  it('returns false without publishing when the private profile write fails', async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const profile = await createDefaultProfile(
      { uid: 'user-1', email: 'local@test.com', username: 'LocalUser' },
      '/avatars/flat-crane.webp',
    )
    setDoc.mockRejectedValueOnce(new Error('offline'))

    await expect(useFirestoreSyncAdapter().push(profile)).resolves.toBe(false)
    expect(publishMyLeaderboard).not.toHaveBeenCalled()
  })

  it('returns false when leaderboard publish fails in a retryable way', async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const profile = await createDefaultProfile(
      { uid: 'user-1', email: 'local@test.com', username: 'LocalUser' },
      '/avatars/flat-crane.webp',
    )
    publishMyLeaderboard.mockResolvedValueOnce({
      ok: false,
      retryable: true,
      status: 503,
      error: 'internal_error',
    })

    await expect(useFirestoreSyncAdapter().push(profile)).resolves.toBe(false)
    expect(setDoc).toHaveBeenCalledOnce()
  })

  it('does not publish when the signed-in account changed during the private write', async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const profile = await createDefaultProfile(
      { uid: 'user-1', email: 'local@test.com', username: 'LocalUser' },
      '/avatars/flat-crane.webp',
    )
    setDoc.mockImplementationOnce(async () => {
      authState.uid = 'user-2'
    })

    await expect(useFirestoreSyncAdapter().push(profile)).resolves.toBe(false)
    expect(setDoc).toHaveBeenCalledOnce()
    expect(publishMyLeaderboard).not.toHaveBeenCalled()
  })

  it('does not write when the signed-in account does not match the profile', async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const profile = await createDefaultProfile(
      { uid: 'user-1', email: 'local@test.com', username: 'LocalUser' },
      '/avatars/flat-crane.webp',
    )
    authState.uid = 'user-2'

    await expect(useFirestoreSyncAdapter().push(profile)).resolves.toBe(false)
    expect(setDoc).not.toHaveBeenCalled()
    expect(publishMyLeaderboard).not.toHaveBeenCalled()
  })

  it('does not retry a rejected leaderboard payload after the private profile is saved', async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    const { useFirestoreSyncAdapter } = await import('../useFirestoreSyncAdapter')
    const profile = await createDefaultProfile(
      { uid: 'user-1', email: 'local@test.com', username: 'LocalUser' },
      '/avatars/flat-crane.webp',
    )
    publishMyLeaderboard.mockResolvedValueOnce({
      ok: false,
      retryable: false,
      status: 409,
      error: 'record_out_of_bounds',
    })

    await expect(useFirestoreSyncAdapter().push(profile)).resolves.toBe(true)
    expect(setDoc).toHaveBeenCalledOnce()
  })
})
