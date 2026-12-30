<template>
  <div
    class="relative flex items-center justify-center w-full h-full min-h-screen overflow-hidden border-frame -z-10"
  >
    <!-- Dark overlay for dark mode -->
    <div
      class="absolute inset-0 z-20 duration-300 dark:bg-linear-to-r dark:from-black/30 dark:via-black/10 dark:to-black/30"
    />
    <div class="fixed inset-0 -z-20">
      <img
        src="/images/bg-landing-1920.webp"
        srcset="
          /images/bg-landing-640.webp   640w,
          /images/bg-landing-768.webp   768w,
          /images/bg-landing-1024.webp 1024w,
          /images/bg-landing-1280.webp 1280w,
          /images/bg-landing-1536.webp 1536w,
          /images/bg-landing-1920.webp 1920w
        "
        class="absolute z-5 object-cover w-full h-full dark:invert animate-ping [animation-duration:10s] motion-reduce:animate-none"
        width="1920"
        height="1091"
        sizes="(min-width: 1536px) 100vw, (min-width: 1280px) 75vw, (min-width: 768px) 50vw, 100vw"
        alt="animated background overlay"
      />
      <img
        src="/images/bg-landing-1920.webp"
        srcset="
          /images/bg-landing-640.webp   640w,
          /images/bg-landing-768.webp   768w,
          /images/bg-landing-1024.webp 1024w,
          /images/bg-landing-1280.webp 1280w,
          /images/bg-landing-1536.webp 1536w,
          /images/bg-landing-1920.webp 1920w
        "
        class="object-cover w-full h-full dark:invert"
        width="1920"
        height="1091"
        sizes="(min-width: 1536px) 100vw, (min-width: 1280px) 75vw, (min-width: 768px) 50vw, 100vw"
        fetchpriority="high"
        alt="background-image"
      />
    </div>
    <!-- Left Oval -->
    <div
      class="fixed left-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-[32vw] h-[80vh]"
    >
      <div
        class="static bg-transparent rounded-full aspect-3/4 w-full h-full flex items-center justify-center overflow-hidden inert"
      >
        <img
          src="/images/flowers-landing1-704.webp"
          srcset="
            /images/flowers-landing1-128.webp 128w,
            /images/flowers-landing1-192.webp 192w,
            /images/flowers-landing1-256.webp 256w,
            /images/flowers-landing1-384.webp 384w,
            /images/flowers-landing1-512.webp 512w,
            /images/flowers-landing1-704.webp 704w
          "
          class="object-contain w-full h-full transition-opacity duration-300 opacity-0 lg:opacity-100"
          width="704"
          height="1080"
          sizes="32vw"
          alt=""
        />
      </div>
    </div>
    <!-- Right Oval -->
    <div
      class="fixed right-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-[32vw] h-[80vh]"
    >
      <div
        class="bg-transparent rounded-full aspect-3/4 w-full h-full flex items-center justify-center overflow-hidden inert"
      >
        <img
          src="/images/flowers-landing2-704.webp"
          srcset="
            /images/flowers-landing2-128.webp 128w,
            /images/flowers-landing2-192.webp 192w,
            /images/flowers-landing2-256.webp 256w,
            /images/flowers-landing2-384.webp 384w,
            /images/flowers-landing2-512.webp 512w,
            /images/flowers-landing2-704.webp 704w
          "
          class="object-contain w-full h-full transition-opacity duration-300 opacity-0 lg:opacity-100"
          width="704"
          height="1080"
          sizes="32vw"
          alt=""
        />
      </div>
    </div>
    <!-- Centered content -->
    <div
      :class="[
        'relative z-20 flex flex-col items-center justify-center gap-3 pb-32 sm:pb-24 md:pb-16',
        isMobile
          ? 'landscape:flex-row landscape:justify-around landscape:w-full landscape:pb-16'
          : '',
      ]"
    >
      <img
        src="/images/logo-title-180.webp"
        srcset="
          /images/logo-title-100.webp 100w,
          /images/logo-title-120.webp 120w,
          /images/logo-title-180.webp 180w,
          /images/logo-title-240.webp 240w,
          /images/logo-title-360.webp 360w
        "
        width="180"
        height="330"
        :class="[
          'w-[100px] mb-1 sm:w-[120px] sm:mb-2',
          isMobile ? 'landscape:w-[25dvh]' : 'md:w-[180px]',
        ]"
        :alt="t('game.title')"
        sizes="(min-width: 768px) 180px, (min-width: 640px) 120px, 100px"
      />
      <h1 class="sr-only">{{ t('game.title') }}</h1>

      <div class="flex flex-col items-center gap-6 sm:gap-8 mt-12">
        <div class="flex flex-col md:flex-row md:items-start items-center gap-6">
          <!-- Single Player Section -->
          <div class="flex flex-col items-center gap-3">
            <h2 class="text-sm font-semibold tracking-wide uppercase text-text-secondary">
              {{ t('game.modes.singlePlayer') }}
            </h2>

            <!-- Resume Single Player Button -->
            <div
              v-if="hasSinglePlayerSave"
              class="flex flex-col items-center"
            >
              <button
                :class="[
                  'play-now-button rounded-xs border-2 border-[#23221c] shadow-md hover:border-primary transition-all duration-200 min-w-[120px] sm:min-w-[150px] h-[50px] sm:h-[55px] p-3',
                  'bg-linear-to-b from-green-100 to-green-200 dark:from-green-200 dark:to-green-300',
                  'text-[#23221c] font-bold text-lg',
                  'hover:from-green-200 hover:to-green-300 dark:hover:from-green-300 dark:hover:to-green-400',
                  'active:from-green-300 active:to-green-400',
                  'ring-1 ring-inset ring-offset-2 ring-[#23221c]/30 ring-offset-border/20',
                ]"
                @click="resumeSinglePlayerGame"
                :disabled="isLoading"
              >
                {{ isLoading ? t('common.actions.loading') : t('game.actions.resumeGame') }}
              </button>

              <!-- Save Info -->
              <div class="flex flex-col items-center gap-2 mt-3">
                <div class="text-xs text-text-secondary">
                  {{ t('game.saveInfo.lastSaved') }}:
                  {{ formatSaveDate(singlePlayerSave?.timestamp) }}
                </div>
                <button
                  class="px-3 py-1 text-xs font-medium text-red-500 transition-colors duration-300 border border-red-300 rounded-xs hover:bg-red-50 hover:border-red-400 dark:hover:bg-red-950/30"
                  @click="deleteSinglePlayerSave"
                  :title="t('game.actions.deleteSave')"
                >
                  {{ t('common.actions.delete') }}
                </button>
              </div>
            </div>

            <!-- New Single Player Button -->
            <button
              v-else
              :class="[
                'play-now-button rounded-xs border-2 border-[#23221c] shadow-md hover:border-primary transition-all duration-200 min-w-[120px] sm:min-w-[150px] h-[50px] sm:h-[55px] p-3',
                'bg-linear-to-b from-amber-100 to-amber-200 dark:from-amber-200 dark:to-amber-300',
                'text-[#23221c] font-bold text-lg',
                'hover:from-amber-200 hover:to-amber-300 dark:hover:from-amber-300 dark:hover:to-amber-400',
                'active:from-amber-300 active:to-amber-400',
                'ring-1 ring-inset ring-offset-2 ring-[#23221c]/30 ring-offset-border/20',
              ]"
              @click="startNewSinglePlayerGame"
              :disabled="isLoading"
            >
              {{ t('common.actions.playNow') }}
            </button>
          </div>

          <!-- Multiplayer Section -->
          <div
            v-if="!isGuest"
            class="flex flex-col items-center gap-3"
          >
            <h2 class="text-sm font-semibold tracking-wide uppercase text-text-secondary">
              {{ t('game.modes.multiplayer') }}
            </h2>

            <!-- Resume Multiplayer Button -->
            <div
              v-if="hasMultiplayerSave"
              class="flex flex-col items-center"
            >
              <button
                :class="[
                  'play-now-button rounded-xs border-2 border-[#23221c] shadow-md hover:border-primary transition-all duration-200 min-w-[120px] sm:min-w-[150px] h-[50px] sm:h-[55px] p-3',
                  'bg-linear-to-b from-blue-100 to-blue-200 dark:from-blue-200 dark:to-blue-300',
                  'text-[#23221c] font-bold text-lg',
                  'hover:from-blue-200 hover:to-blue-300 dark:hover:from-blue-300 dark:hover:to-blue-400',
                  'active:from-blue-300 active:to-blue-400',
                  'ring-1 ring-inset ring-offset-2 ring-[#23221c]/30 ring-offset-border/20',
                ]"
                @click="resumeMultiplayerGame"
                :disabled="isLoading"
              >
                {{ isLoading ? t('common.actions.loading') : t('game.actions.resumeMatch') }}
              </button>

              <!-- Save Info -->
              <div class="flex flex-col items-center gap-2 mt-3">
                <div class="text-xs text-text-secondary">
                  {{ t('game.saveInfo.lastSaved') }}:
                  {{ formatSaveDate(multiplayerSave?.timestamp) }}
                </div>
                <button
                  class="px-3 py-1 text-xs font-medium text-red-500 transition-colors duration-300 border border-red-300 rounded-xs hover:bg-red-50 hover:border-red-400 dark:hover:bg-red-950/30"
                  @click="deleteMultiplayerSave"
                  :title="t('game.actions.deleteSave')"
                >
                  {{ t('common.actions.delete') }}
                </button>
              </div>
            </div>

            <!-- New Multiplayer Button -->
            <button
              v-else
              :class="[
                'play-now-button rounded-xs border-2 border-[#23221c] shadow-md hover:border-primary transition-all duration-200 min-w-[120px] sm:min-w-[150px] h-[50px] sm:h-[55px] p-3',
                'bg-linear-to-b from-purple-100 to-purple-200 dark:from-purple-200 dark:to-purple-300',
                'text-[#23221c] font-bold text-lg',
                'hover:from-purple-200 hover:to-purple-300 dark:hover:from-purple-300 dark:hover:to-purple-400',
                'active:from-purple-300 active:to-purple-400',
                'ring-1 ring-inset ring-offset-2 ring-[#23221c]/30 ring-offset-border/20',
              ]"
              @click="startNewMultiplayerGame"
              :disabled="isLoading"
            >
              {{ t('game.actions.newMatch') }}
            </button>

            <!-- Stale match notification -->
            <div
              v-if="staleMatchMessage"
              class="px-3 py-2 text-xs font-medium text-amber-700 bg-amber-100 border border-amber-300 rounded-xs dark:text-amber-300 dark:bg-amber-900/30 dark:border-amber-700"
            >
              {{ staleMatchMessage }}
            </div>
          </div>
        </div>
        <div class="flex flex-col gap-1">
          <!-- Options Button - Show for everyone with profile -->
          <button
            class="min-w-[120px] px-4 py-2 mt-1 text-sm font-medium transition-all duration-200 bg-transparent border rounded-xs sm:mt-2 text-text-secondary border-border/30 hover:bg-surface/50 hover:border-border/60 hover:text-text"
            @click="() => openOptions()"
          >
            {{ t('common.actions.options') }}
          </button>

          <!-- Leaderboard Button - Only for authenticated users -->
          <button
            v-if="!isGuest"
            class="uppercase min-w-[120px] px-4 py-2 mt-1 text-sm font-medium transition-all duration-200 bg-transparent border rounded-xs sm:mt-2 text-text-secondary border-border/30 hover:bg-surface/50 hover:border-border/60 hover:text-text"
            @click="goToRankings"
          >
            {{ t('rankings.title') }}
          </button>

          <!-- Sign In Button - For guests (replaces Rankings) -->
          <button
            v-if="isGuest"
            class="uppercase min-w-[120px] px-4 py-2 mt-1 text-sm font-medium transition-all duration-200 bg-transparent border rounded-xs sm:mt-2 text-text-secondary border-border/30 hover:bg-surface/50 hover:border-border/60 hover:text-text"
            @click="goToLogin"
          >
            {{ t('common.actions.signIn') }}
          </button>
        </div>
      </div>
    </div>
    <div class="fixed bottom-0 z-50 w-full">
      <StartScreenFooter />
    </div>

    <Teleport to="body">
      <ClientOnly>
        <Suspense>
          <AnnouncementButton />
        </Suspense>
        <Suspense>
          <AnnouncementBanner />
        </Suspense>
      </ClientOnly>
    </Teleport>
    <NewMatchModal
      :open="showNewMatchModal"
      @close="showNewMatchModal = false"
      @game-created="handleGameCreated"
      @game-joined="handleGameJoined"
    />
  </div>
</template>

<script setup lang="ts">
import { useConfigStore } from '~~/stores/configStore'
import { useGameDataStore } from '~~/stores/gameDataStore'
import NewMatchModal from '~/components/modal/NewMatchModal.vue'

const emit = defineEmits(['start-game'])
const {
  current: currentProfile,
  getProfile,
  hasLocalProfile,
  getLocalData,
  loadLocalGuestProfile,
} = useProfile()
const { openOptions } = useOptionsPanel()
const { t } = useI18n()
const localeRoute = useLocaleRoute()

const { isMobile } = useDevice()

// Auth state from Firebase (vuefire)
const authUser = useCurrentUser()

// Determine if the current player should be treated as a guest in the UI.
// We treat "no Firebase user" as guest until/unless the player starts a game,
// at which point a local guest profile will be created lazily.
const isGuest = computed(() => !authUser.value)

// Game save management
const {
  listSavedGames,
  deleteSavedGame,
  loadGameFromStorage,
  listMultiplayerGames,
  getMultiplayerGame,
  initializeSync,
} = useStoreManager()
const isLoading = ref(false)

// Multiplayer modal state. An open lobby holds PWA reloads so a waiting
// room is not torn down by a deploy.
const showNewMatchModal = ref(false)
const { acquire: acquireUpdateHold, lobbyOpen } = usePwaUpdateGate()
watch(
  showNewMatchModal,
  (open) => {
    lobbyOpen.value = open
  },
  { immediate: true },
)
onUnmounted(() => {
  lobbyOpen.value = false
})

// Check for saved games (separate single-player and multiplayer)
const savedGames = ref<
  Array<{
    key: string
    timestamp: number
    gameId: string
    mode: 'single' | 'multiplayer'
    p1?: string | null
    p2?: string | null
    activePlayer?: string | null
  }>
>([])

// Separate saves by mode
const singlePlayerSave = computed(() => savedGames.value.find((s) => s.mode === 'single') || null)
const multiplayerSave = computed(
  () => savedGames.value.find((s) => s.mode === 'multiplayer') || null,
)

const hasSinglePlayerSave = computed(() => singlePlayerSave.value !== null)
const hasMultiplayerSave = computed(() => multiplayerSave.value !== null)

const config = useConfigStore()

// Card design composable (shared across helpers)
const { currentDesign, getStoredDesign, saveDesignToStorage, isNew } = useCardDesign()

/**
 * Initialize config store from the loaded profile settings, if available.
 * This is safe to call multiple times; it will no-op once settings are loaded.
 */
const initializeSettingsFromProfile = () => {
  if (!currentProfile.value?.settings) return
  if (config.settingsLoaded === true) return

  config.loadUserSettings(currentProfile.value.settings as any)
}

/**
 * Initialize the current card design from profile + localStorage.
 * Only applies when currentDesign is unset or at SYSTEM_DEFAULT_DESIGN.
 */
const initializeDesignFromProfile = () => {
  const unlockedDesigns = currentProfile.value?.designs.unlocked ?? []
  const favoriteDesigns = currentProfile.value?.designs.liked ?? []

  // Try to get design from localStorage first
  const storedDesign = getStoredDesign()

  // Check if stored design is available to the user
  const isStoredDesignAvailable = storedDesign && unlockedDesigns.includes(storedDesign)


  // Do not override an explicit non-default selection
  if (currentDesign.value && currentDesign.value !== SYSTEM_DEFAULT_DESIGN) {
    // If stored design is invalid but a non-default current exists, normalize storage
    if (storedDesign && !isStoredDesignAvailable && storedDesign !== currentDesign.value) {
      saveDesignToStorage(currentDesign.value)
    }
    return
  }

  const defaultDesign = unlockedDesigns.find(isNew) || SYSTEM_DEFAULT_DESIGN

  if (isStoredDesignAvailable) {
    // Use stored design if it's available
    currentDesign.value = storedDesign
  } else if (currentProfile.value?.isGuest) {
    currentDesign.value = defaultDesign
  } else {
    currentDesign.value = unlockedDesigns.find((d) => favoriteDesigns.includes(d)) || defaultDesign
  }
}

// Toast message for stale multiplayer saves
const staleMatchMessage = ref<string | null>(null)

// Check for saved games on mount only
onMounted(async () => {
  savedGames.value = await listSavedGames()

  // Verify multiplayer save status against Firestore
  const mpSave = savedGames.value.find((s) => s.mode === 'multiplayer')
  if (mpSave && mpSave.gameId && authUser.value) {
    try {
      initializeSync()
      const remoteGame = await getMultiplayerGame(mpSave.gameId)
      if (!remoteGame || remoteGame.status !== 'active') {
        await deleteSavedGame(mpSave.key)
        savedGames.value = await listSavedGames()
        staleMatchMessage.value = t('multiplayer.disconnect.matchEnded')
      }
    } catch (error) {
      console.error('Failed to verify multiplayer game status:', error)
    }
  }

  // If a profile is already available, hydrate settings and design immediately.
  initializeSettingsFromProfile()
  initializeDesignFromProfile()

  // Auto-start a new game if returning from results page via "Play Again"
  const playAgain = useState('play-again', () => false)
  if (playAgain.value) {
    playAgain.value = false
    await startNewSinglePlayerGame()
    return
  }

  // For existing guests: if a local guest profile already exists, load it so
  // the options menu reflects their saved settings and design before starting a game.
  if (!authUser.value && !currentProfile.value) {
    try {
      const hasGuest = await hasLocalProfile('guest_profile')
      if (hasGuest) {
        const existingGuest = await getLocalData('guest_profile')
        if (existingGuest) {
          await loadLocalGuestProfile(existingGuest)
          initializeSettingsFromProfile()
          initializeDesignFromProfile()
        }
      }
    } catch (error) {
      console.error('Failed to load existing guest profile:', error)
    }
  }
})

// React to profile loading after StartScreen has mounted.
watch(
  currentProfile,
  (newProfile) => {
    if (!newProfile) return
    initializeSettingsFromProfile()
    initializeDesignFromProfile()
  },
  { flush: 'post' },
)

/**
 * Ensure there is an appropriate player profile before starting/resuming a game.
 * - If a Firebase user is present, ensure their authenticated profile is loaded.
 * - If no Firebase user and no current profile, lazily create and load a guest profile.
 */
const ensurePlayerProfile = async () => {
  // If the user is authenticated, make sure their profile is loaded
  if (authUser.value) {
    if (!currentProfile.value || currentProfile.value.uid !== authUser.value.uid) {
      await getProfile(authUser.value)
    }
  } else if (!currentProfile.value) {
    // Unauthenticated: lazily create/load a guest profile only when starting a game
    const { createLocalGuestProfile } = await import('~/composables/usePlayerProfile')
    const { loadLocalGuestProfile } = useProfile()

    const guestProfile = await createLocalGuestProfile()
    await loadLocalGuestProfile(guestProfile)
  }

  // After ensuring a profile exists, hydrate settings and design.
  initializeSettingsFromProfile()
  initializeDesignFromProfile()
}

const goToLogin = () => {
  const route = localeRoute({ name: 'sign-in' })
  if (route) {
    navigateTo(route.fullPath)
  }
}

const goToRankings = () => {
  navigateTo(localeRoute('/rankings'))
}

// Game save handlers
const resumeSinglePlayerGame = async () => {
  if (!singlePlayerSave.value) return
  const releaseUpdateHold = acquireUpdateHold()

  isLoading.value = true
  try {
    await ensurePlayerProfile()

    // Set global state to indicate we're resuming from save
    const resumeState = useState('resume-save', () => ({
      isResuming: false,
      saveKey: '',
      saveData: null as any,
      mode: 'single' as 'single' | 'multiplayer',
    }))

    // Load the save data from IndexedDB
    const success = await loadGameFromStorage(singlePlayerSave.value.key)
    if (success) {
      // Store the save key and mode for later deletion after resume
      resumeState.value = {
        isResuming: true,
        saveKey: singlePlayerSave.value.key,
        saveData: null, // Data already loaded into stores
        mode: 'single',
      }

      // Start the game - it will handle the deferred loading
      emit('start-game')
    } else {
      console.error('Failed to load saved game data')
    }
  } catch (error) {
    console.error('Error preparing resume:', error)
  } finally {
    isLoading.value = false
    releaseUpdateHold()
  }
}

const resumeMultiplayerGame = async () => {
  if (!multiplayerSave.value) return
  const releaseUpdateHold = acquireUpdateHold()

  isLoading.value = true
  try {
    await ensurePlayerProfile()

    // Populate multiplayer meta from the save's metadata
    const multiplayerMeta = useState<{
      isNew: boolean
      gameId: string
      p1: string
      p2: string
      activePlayerUid: string
    }>('multiplayer-game-meta', () => ({
      isNew: false,
      gameId: '',
      p1: '',
      p2: '',
      activePlayerUid: '',
    }))

    multiplayerMeta.value = {
      isNew: false,
      gameId: multiplayerSave.value.gameId,
      p1: multiplayerSave.value.p1 || '',
      p2: multiplayerSave.value.p2 || '',
      activePlayerUid: multiplayerSave.value.activePlayer || '',
    }

    // Set global state to indicate we're resuming a multiplayer game
    const resumeState = useState('resume-save', () => ({
      isResuming: false,
      saveKey: '',
      saveData: null as any,
      mode: 'single' as 'single' | 'multiplayer',
    }))

    resumeState.value = {
      isResuming: true,
      saveKey: multiplayerSave.value.key,
      saveData: null,
      mode: 'multiplayer',
    }

    // Start the game - index.vue will handle rejoin via the orchestrator
    emit('start-game')
  } catch (error) {
    console.error('Error preparing multiplayer resume:', error)
  } finally {
    isLoading.value = false
    releaseUpdateHold()
  }
}

const startNewSinglePlayerGame = async () => {
  const releaseUpdateHold = acquireUpdateHold()
  try {
    await ensurePlayerProfile()

    // Clear any existing single-player save when starting new game
    if (hasSinglePlayerSave.value && singlePlayerSave.value) {
      await deleteSavedGame(singlePlayerSave.value.key)
      savedGames.value = await listSavedGames()
    }

    // Clear resume state to ensure normal game initialization
    const resumeState = useState('resume-save', () => ({
      isResuming: false,
      saveKey: '',
      saveData: null as any,
      mode: 'single' as 'single' | 'multiplayer',
    }))

    resumeState.value = {
      isResuming: false,
      saveKey: '',
      saveData: null,
      mode: 'single',
    }

    // Completed matches keep their id so the final save still hits the same
    // document. A new single-player game (including Play Again) needs a fresh one.
    useGameDataStore().generateGameId()

    emit('start-game')
  } finally {
    releaseUpdateHold()
  }
}

const startNewMultiplayerGame = async () => {
  showNewMatchModal.value = true
}

const handleGameCreated = async ({ gameId }: { gameId: string; code: string }) => {
  showNewMatchModal.value = false
  const releaseUpdateHold = acquireUpdateHold()
  try {
    // Initialize multiplayer sync adapter and fetch latest multiplayer game meta
    initializeSync()
    const games = await listMultiplayerGames()
    const game = games.find((g) => g.gameId === gameId)

    if (!game) {
      savedGames.value = await listSavedGames()
      await resumeMultiplayerGame()
      return
    }

    // Store multiplayer game metadata for specialized multiplayer initialization on game start
    const multiplayerMeta = useState<{
      isNew: boolean
      gameId: string
      p1: string
      p2: string
      activePlayerUid: string
    }>('multiplayer-game-meta', () => ({
      isNew: false,
      gameId: '',
      p1: '',
      p2: '',
      activePlayerUid: '',
    }))

    multiplayerMeta.value = {
      isNew: true,
      gameId: game.gameId,
      p1: game.p1,
      p2: game.p2,
      activePlayerUid: game.activePlayer,
    }

    // Ensure we start a brand new multiplayer game (not resuming)
    const resumeState = useState('resume-save', () => ({
      isResuming: false,
      saveKey: '',
      saveData: null as any,
      mode: 'single' as 'single' | 'multiplayer',
    }))

    resumeState.value = {
      isResuming: false,
      saveKey: '',
      saveData: null,
      mode: 'multiplayer',
    }

    // Let GameLayout / pages/index handle specialized multiplayer initialization
    emit('start-game')
  } finally {
    releaseUpdateHold()
  }
}

const handleGameJoined = async ({ gameId }: { gameId: string }) => {
  showNewMatchModal.value = false
  const releaseUpdateHold = acquireUpdateHold()
  try {
    // Initialize multiplayer sync adapter and fetch latest multiplayer game meta
    initializeSync()
    const games = await listMultiplayerGames()
    const game = games.find((g) => g.gameId === gameId)

    if (!game) {
      savedGames.value = await listSavedGames()
      await resumeMultiplayerGame()
      return
    }

    // Store multiplayer game metadata for specialized multiplayer initialization on game start
    const multiplayerMeta = useState<{
      isNew: boolean
      gameId: string
      p1: string
      p2: string
      activePlayerUid: string
    }>('multiplayer-game-meta', () => ({
      isNew: false,
      gameId: '',
      p1: '',
      p2: '',
      activePlayerUid: '',
    }))

    multiplayerMeta.value = {
      isNew: true,
      gameId: game.gameId,
      p1: game.p1,
      p2: game.p2,
      activePlayerUid: game.activePlayer,
    }

    // Ensure we start a brand new multiplayer game (not resuming)
    const resumeState = useState('resume-save', () => ({
      isResuming: false,
      saveKey: '',
      saveData: null as any,
      mode: 'single' as 'single' | 'multiplayer',
    }))

    resumeState.value = {
      isResuming: false,
      saveKey: '',
      saveData: null,
      mode: 'multiplayer',
    }

    // Let GameLayout / pages/index handle specialized multiplayer initialization
    emit('start-game')
  } finally {
    releaseUpdateHold()
  }
}

const deleteSinglePlayerSave = async () => {
  if (!singlePlayerSave.value) return

  if (confirm(t('game.confirmations.deleteSave'))) {
    const success = await deleteSavedGame(singlePlayerSave.value.key)
    if (success) {
      savedGames.value = await listSavedGames()
    }
  }
}

const deleteMultiplayerSave = async () => {
  if (!multiplayerSave.value) return

  if (confirm(t('game.confirmations.deleteSave'))) {
    const success = await deleteSavedGame(multiplayerSave.value.key)
    if (success) {
      savedGames.value = await listSavedGames()
    }
  }
}

const formatSaveDate = (timestamp?: number) => {
  if (!timestamp) return ''
  return new Date(timestamp).toLocaleString()
}
</script>

<style scoped>
/* Double border */
.border-frame {
  position: relative;
}
.border-frame::before,
.border-frame::after {
  content: '';
  position: absolute;
  pointer-events: none;
  z-index: 30;
  border-radius: 0;
}
.border-frame::before {
  inset: 0;
  border: 6px solid #111;
}
.border-frame::after {
  inset: 6px;
  border: 3px solid #a02c2c;
}

.inert {
  user-select: none;
  pointer-events: none;
  z-index: -50;
}
</style>
