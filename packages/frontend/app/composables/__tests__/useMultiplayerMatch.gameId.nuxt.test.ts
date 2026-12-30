import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameDataStore } from '~~/stores/gameDataStore'

const firestore = vi.hoisted(() => ({
  setDoc: vi.fn().mockResolvedValue(undefined),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false }),
}))

const storeManager = vi.hoisted(() => ({
  serializeGameState: vi.fn(),
  saveMultiplayerGame: vi.fn().mockResolvedValue(undefined),
  syncMultiplayerGame: vi.fn(),
  initializeSync: vi.fn(),
}))

mockNuxtImport('useProfile', () => () => ({
  current: ref({ uid: 'host-1' }),
}))
mockNuxtImport('useStoreManager', () => () => storeManager)
mockNuxtImport('usePresence', () => () => ({
  initializePresence: vi.fn().mockResolvedValue(undefined),
  cleanup: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn((_db: unknown, collectionName: string, id: string) => ({ collectionName, id })),
  getDoc: firestore.getDoc,
  getDocs: vi.fn(),
  getFirestore: vi.fn(() => ({})),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  setDoc: firestore.setDoc,
  Timestamp: { fromDate: (date: Date) => date },
  updateDoc: vi.fn(),
  where: vi.fn(),
}))

describe('useMultiplayerMatch game id', () => {
  beforeEach(() => {
    firestore.setDoc.mockClear()
    firestore.getDoc.mockClear()
    firestore.getDoc.mockResolvedValue({ exists: () => false })
    storeManager.saveMultiplayerGame.mockClear()
    storeManager.serializeGameState.mockImplementation(async () => ({
      gameId: useGameDataStore().gameId,
    }))
  })

  it('creates a rematch under a fresh id instead of reusing the completed match id', async () => {
    const ds = useGameDataStore()
    const completedMatchId = ds.gameId
    const { useMultiplayerMatch } = await import('../useMultiplayerMatch')

    const { gameId } = await useMultiplayerMatch().createGame()

    expect(gameId).not.toBe(completedMatchId)
    expect(ds.gameId).toBe(gameId)
    expect(firestore.setDoc).toHaveBeenCalledWith(
      { collectionName: 'multiplayer_games', id: gameId },
      expect.objectContaining({ gameId, p1: 'host-1', status: 'waiting' }),
    )
  })
})
