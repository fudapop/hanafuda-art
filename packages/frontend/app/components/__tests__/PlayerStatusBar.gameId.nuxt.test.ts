import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PlayerStatusBar from '~/components/PlayerStatusBar.vue'
import { useGameDataStore } from '~~/stores/gameDataStore'

const updateGameRecord = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))

mockNuxtImport('useI18n', () => () => ({ t: (key: string) => key }))
mockNuxtImport('useProfile', () => () => ({
  current: ref({ uid: 'player-1', username: 'Player', avatar: '' }),
  updateGameRecord,
}))
mockNuxtImport('useLocalPlayerPerspective', () => () => ({
  selfKey: ref('p1'),
  opponentKey: ref('p2'),
  isMultiplayerGame: ref(true),
}))
mockNuxtImport('usePresence', () => () => ({ opponentPresence: ref(null) }))

vi.mock('firebase/firestore', () => ({
  getFirestore: () => ({}),
  doc: (_db: unknown, collection: string, id: string) => ({ collection, id }),
  getDoc: vi.fn(),
}))

describe('PlayerStatusBar game id', () => {
  beforeEach(() => {
    updateGameRecord.mockClear()
    const ds = useGameDataStore()
    ds.reset()
    ds.gameOver = false
    useState('start').value = true
    useState('multiplayer-opponent', () => null).value = null
  })

  it('keeps the completed match id after game over so later saves reuse the same document', async () => {
    const ds = useGameDataStore()
    const matchId = ds.gameId
    const wrapper = await mountSuspended(PlayerStatusBar, {
      shallow: true,
      props: { user: { username: 'Player', avatar: '' } },
    })

    try {
      ds.gameOver = true
      await nextTick()
      await vi.waitFor(() => {
        expect(updateGameRecord).toHaveBeenCalled()
      })
      expect(ds.gameId).toBe(matchId)
    } finally {
      wrapper.unmount()
    }
  })
})
