import { storeToRefs } from 'pinia'
import { useGameDataStore } from '~~/stores/gameDataStore'
import { usePlayerStore, type PlayerKey } from '~~/stores/playerStore'
import { useRulesStore } from '~~/stores/rulesStore'

const watcher = ref()
const motionWatcher = ref()

export const useDecisionHandler = () => {
  type KoikoiDecision = 'stop' | 'koikoi' | 'pending' | null

  const ps = usePlayerStore()
  const useDecision = (): Ref<KoikoiDecision> => useState('decision', () => null)
  const useCalledBy = (): Ref<PlayerKey | null> => useState('calledBy', () => null)

  const decision = useDecision()
  const calledBy = useCalledBy()
  const getDecision = computed(() => decision.value)
  const getCaller = computed(() => calledBy.value)

  const decisionIsPending = computed(() => decision.value === 'pending')

  const koikoiIsCalled = computed(() => decision.value === 'koikoi')
  const applyDecision = (choice: 'stop' | 'koi-koi') => {
    const isMultiplayerGame = useState('is-multiplayer-game', () => false)
    if (isMultiplayerGame.value) return
    useRulesStore().apply({ type: 'decide', choice })
  }

  const callKoikoi = () => {
    const { nextTableEnabled } = useNextTable()
    const motion = useNextTableMotion()
    if (nextTableEnabled.value && motion.busy.value) {
      motion.pendingDecision.value = 'koi-koi'
      return
    }
    // Apply while decision is still pending so hydration can enter the
    // engine's decision phase. collect() has already resynced from stores.
    applyDecision('koi-koi')
    calledBy.value = ps.activePlayer.id
    decision.value = 'koikoi'
    ds.logPlayerAction(ps.activePlayer.id, 'koi-koi')
  }

  const callKoikoiFor = async (player: PlayerKey) => {
    // Reset first so watchers see a false→true transition even if
    // decision is already 'koikoi' from a previous call in the same round.
    if (decision.value === 'koikoi') {
      decision.value = null
      await nextTick()
    }
    calledBy.value = player
    decision.value = 'koikoi'
  }

  const stopIsCalled = computed(() => decision.value === 'stop')
  const callStop = () => {
    const { nextTableEnabled } = useNextTable()
    const motion = useNextTableMotion()
    if (nextTableEnabled.value && motion.busy.value) {
      motion.pendingDecision.value = 'stop'
      return
    }
    applyDecision('stop')
    calledBy.value = ps.activePlayer.id
    decision.value = 'stop'
    ds.logPlayerAction(ps.activePlayer.id, 'stop')
  }

  const motion = useNextTableMotion()
  if (!motionWatcher.value) {
    motionWatcher.value = watch(
      () => motion.busy.value,
      (busy) => {
        if (busy || !motion.pendingDecision.value) return
        const choice = motion.pendingDecision.value
        motion.pendingDecision.value = null
        if (choice === 'stop') callStop()
        else callKoikoi()
      },
    )
  }

  const noCalls = computed(() => decision.value === null)

  const makeDecision = async (): Promise<KoikoiDecision> => {
    decision.value = 'pending'
    while (decisionIsPending.value) {
      // console.log('Player is deciding...')
      await sleep(500)
    }
    // if (decision.value) console.info(decision.value.toUpperCase(), 'was called.')
    return decision.value
  }

  const ds = useGameDataStore()
  const { roundOver, gameOver } = storeToRefs(ds)

  if (!watcher.value) {
    watcher.value = watch([roundOver, gameOver], () => {
      if (roundOver.value === false || gameOver.value) {
        decision.value = null
        calledBy.value = null
      }
    })
  }

  const cleanup = () => {
    // The reset watcher is flush-deferred. Stopping it on leave drops a STOP
    // that would otherwise end the next game's first turn.
    decision.value = null
    calledBy.value = null
    if (watcher.value) {
      watcher.value()
      watcher.value = null
    }
    // The queue watcher is created during page setup, so Vue stops it on
    // unmount. Clear the module handle or the next visit never re-registers it.
    motion.pendingDecision.value = null
    if (motionWatcher.value) {
      motionWatcher.value()
      motionWatcher.value = null
    }
  }

  return {
    // Setters
    callKoikoi,
    callKoikoiFor,
    callStop,
    // Getters (reactive)
    noCalls,
    koikoiIsCalled,
    stopIsCalled,
    decisionIsPending,
    getDecision,
    getCaller,
    // Functions
    makeDecision,
    cleanup,
  }
}
