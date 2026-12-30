import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import StartScreen from '~/components/StartScreen.vue'
import { useGameDataStore } from '~~/stores/gameDataStore'

const profile = vi.hoisted(() => ({
  current: null as any,
}))

mockNuxtImport('useI18n', () => () => ({ t: (key: string) => key }))
mockNuxtImport('useLocaleRoute', () => () => (route: unknown) => route)
mockNuxtImport('useCurrentUser', () => () => ref(null))
mockNuxtImport('useProfile', () => () => ({
  current: profile.current,
  getProfile: vi.fn(),
  hasLocalProfile: vi.fn().mockResolvedValue(false),
  getLocalData: vi.fn(),
  loadLocalGuestProfile: vi.fn(),
}))
mockNuxtImport('useStoreManager', () => () => ({
  listSavedGames: vi.fn().mockResolvedValue([]),
  deleteSavedGame: vi.fn(),
  loadGameFromStorage: vi.fn(),
  listMultiplayerGames: vi.fn().mockResolvedValue([]),
  getMultiplayerGame: vi.fn(),
  initializeSync: vi.fn(),
}))
mockNuxtImport('useOptionsPanel', () => () => ({ openOptions: vi.fn() }))
mockNuxtImport('usePwaUpdateGate', () => () => ({
  acquire: () => () => {},
  lobbyOpen: ref(false),
}))
mockNuxtImport('useCardDesign', () => () => ({
  currentDesign: ref('default'),
  getStoredDesign: () => null,
  saveDesignToStorage: vi.fn(),
  isNew: () => false,
}))

vi.mock('~/composables/usePlayerProfile', () => ({
  createLocalGuestProfile: vi.fn().mockResolvedValue({ uid: 'guest', settings: {} }),
}))

describe('StartScreen game id', () => {
  beforeEach(async () => {
    const { createDefaultProfile } = await import('~/utils/profile')
    profile.current = ref(await createDefaultProfile({ uid: 'guest' }, 'avatar.webp'))
    useState('play-again', () => false).value = false
  })

  it('assigns a fresh id when starting a new single-player game after a completed match', async () => {
    const ds = useGameDataStore()
    const completedMatchId = ds.gameId
    const wrapper = await mountSuspended(StartScreen, {
      global: {
        stubs: {
          StartScreenFooter: true,
          AnnouncementButton: true,
          AnnouncementBanner: true,
          NewMatchModal: true,
          ClientOnly: { template: '<div><slot /></div>' },
        },
      },
    })

    try {
      const playNow = wrapper.findAll('button').find((button) => button.text().includes('playNow'))
      expect(playNow).toBeTruthy()
      await playNow!.trigger('click')
      await vi.waitFor(() => {
        expect(wrapper.emitted('start-game')).toBeTruthy()
      })
      expect(ds.gameId).not.toBe(completedMatchId)
    } finally {
      wrapper.unmount()
    }
  })
})
