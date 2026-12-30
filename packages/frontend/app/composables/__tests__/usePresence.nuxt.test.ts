import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const rtdb = vi.hoisted(() => {
  const unsubscribers: Array<ReturnType<typeof vi.fn>> = []
  return {
    set: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    onDisconnectCancel: vi.fn().mockResolvedValue(undefined),
    onDisconnectUpdate: vi.fn().mockResolvedValue(undefined),
    onValue: vi.fn((_ref: unknown, callback: (snapshot: { val: () => unknown; exists: () => boolean }) => void) => {
      callback({ val: () => true, exists: () => true })
      const unsubscribe = vi.fn()
      unsubscribers.push(unsubscribe)
      return unsubscribe
    }),
    unsubscribers,
  }
})

mockNuxtImport('useProfile', () => () => ({
  current: ref({ uid: 'user-1' }),
}))

vi.mock('firebase/database', () => ({
  getDatabase: vi.fn(() => ({ name: 'test-rtdb' })),
  ref: vi.fn((_db: unknown, path: string) => ({ path })),
  serverTimestamp: vi.fn(() => 'ts'),
  set: rtdb.set,
  update: rtdb.update,
  onValue: rtdb.onValue,
  onDisconnect: vi.fn(() => ({
    cancel: rtdb.onDisconnectCancel,
    update: rtdb.onDisconnectUpdate,
  })),
}))

describe('usePresence', () => {
  beforeEach(() => {
    rtdb.set.mockClear()
    rtdb.update.mockClear()
    rtdb.onDisconnectCancel.mockClear()
    rtdb.onDisconnectUpdate.mockClear()
    rtdb.onValue.mockClear()
    rtdb.unsubscribers.length = 0
  })

  afterEach(async () => {
    rtdb.onDisconnectCancel.mockReset()
    rtdb.onDisconnectCancel.mockResolvedValue(undefined)
    const { usePresence } = await import('../usePresence')
    await usePresence().cleanup()
  })

  it('does not write presence when cleanup runs without a multiplayer session', async () => {
    const { usePresence } = await import('../usePresence')
    await usePresence().cleanup()

    expect(rtdb.update).not.toHaveBeenCalled()
    expect(rtdb.set).not.toHaveBeenCalled()
    expect(rtdb.onDisconnectCancel).not.toHaveBeenCalled()
  })

  it('does not write status or leave messages before presence is initialized', async () => {
    const { usePresence } = await import('../usePresence')
    const presence = usePresence()

    await presence.setMyStatus('playing')
    await presence.setMessage('bye')

    expect(rtdb.update).not.toHaveBeenCalled()
  })

  it('writes online presence for a multiplayer session and marks offline on cleanup', async () => {
    const starter = (await import('../usePresence')).usePresence()
    const cleaner = (await import('../usePresence')).usePresence()

    await starter.initializePresence('game-abc')

    expect(rtdb.set).toHaveBeenCalledWith(
      { path: 'presence/user-1' },
      expect.objectContaining({
        state: 'online',
        currentGameId: 'game-abc',
      }),
    )

    await cleaner.setMyStatus('playing')
    expect(rtdb.update).toHaveBeenCalledWith(
      { path: 'presence/user-1' },
      expect.objectContaining({
        state: 'playing',
        currentGameId: 'game-abc',
      }),
    )

    rtdb.update.mockClear()
    await cleaner.cleanup()

    expect(rtdb.onDisconnectCancel).toHaveBeenCalled()
    expect(rtdb.update).toHaveBeenCalledWith(
      { path: 'presence/user-1' },
      expect.objectContaining({
        state: 'offline',
        currentGameId: null,
      }),
    )
    expect(rtdb.unsubscribers.every((unsubscribe) => unsubscribe.mock.calls.length > 0)).toBe(true)
  })

  it('does not let a late cleanup tear down a newer presence session', async () => {
    let releaseCancel: (() => void) | undefined
    rtdb.onDisconnectCancel.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          releaseCancel = resolve
        }),
    )

    const presence = (await import('../usePresence')).usePresence()
    await presence.initializePresence('game-1')

    const cleanupPromise = presence.cleanup()
    await vi.waitFor(() => {
      expect(releaseCancel).toBeTypeOf('function')
    })

    const initPromise = presence.initializePresence('game-2')
    releaseCancel!()
    await cleanupPromise
    await initPromise

    rtdb.update.mockClear()
    await presence.setMyStatus('playing')
    expect(rtdb.update).toHaveBeenCalledWith(
      { path: 'presence/user-1' },
      expect.objectContaining({
        state: 'playing',
        currentGameId: 'game-2',
      }),
    )
  })
})
