<template>
  <div
    ref="board"
    class="board-fit relative isolate z-0 h-full min-h-0 min-w-0 overflow-hidden"
    data-next-table
    data-board
    :data-animating="busy ? 'true' : 'false'"
  >
    <div
      class="absolute inset-0"
      aria-hidden="true"
    >
      <button
        v-for="pose in poses"
        :key="pose.card"
        type="button"
        class="motion-card absolute left-0 top-0 overflow-hidden rounded-[var(--card-radius,0.3rem)] border border-black/40 bg-black/20 p-0"
        :data-card="pose.card"
        :data-zone="pose.zone"
        :style="cardStyle(pose)"
        :class="canActivate(pose) ? 'pointer-events-auto' : 'pointer-events-none'"
        :disabled="!canActivate(pose)"
        :aria-hidden="true"
        tabindex="-1"
        @click="() => activate(pose)"
      >
        <CardImage
          :card="pose.faceUp ? pose.card : 'card-back'"
          :src="pose.faceUp ? getCardUrl(pose.card) : getCardUrl('card-back')"
        />
        <span
          v-if="selectedCard === pose.card || matchedCards.includes(pose.card) || focusedCard === pose.card"
          class="pointer-events-none absolute inset-0 rounded-[inherit] ring-inset"
          :class="focusedCard === pose.card ? 'ring-4 ring-sky-300' : 'ring-2 ring-yellow-200'"
        />
      </button>

      <button
        v-if="canDiscard"
        type="button"
        class="absolute bottom-[28%] left-1/2 z-50 -translate-x-1/2 rounded bg-black/60 px-3 py-1 text-sm text-white"
        :class="focusedControl === 'discard' ? 'ring-2 ring-white' : ''"
        data-discard
        @click="discardSelected"
      >
        Discard
      </button>
    </div>

    <div class="sr-only">
      <p aria-live="polite">{{ liveStatus }}</p>

      <section :aria-label="t('game.regions.opponentHand')">
        <ul>
          <li
            v-for="card in opponentHand"
            :key="`opp-${card}`"
          >
            Face-down card
          </li>
        </ul>
      </section>

      <section :aria-label="t('game.regions.field')">
        <ul>
          <li
            v-for="card in fieldCards"
            :key="`field-${card}`"
          >
            <button
              type="button"
              :disabled="!canChooseField(card)"
              @focus="() => focusCard(card)"
              @blur="clearFocus"
              @click="() => chooseField(card)"
            >
              {{ cardLabel(card) }}
            </button>
          </li>
          <li
            v-for="card in revealedCards"
            :key="`revealed-${card}`"
          >
            {{ cardLabel(card) }}
          </li>
        </ul>
        <button
          v-if="canDiscard"
          type="button"
          @focus="focusedControl = 'discard'"
          @blur="clearFocus"
          @click="discardSelected"
        >
          Discard {{ selectedCard ? cardLabel(selectedCard) : '' }}
        </button>
      </section>

      <section :aria-label="t('game.regions.yourHand')">
        <ul>
          <li
            v-for="card in selfHand"
            :key="`hand-${card}`"
          >
            <button
              type="button"
              :disabled="busy || !canInteractLocalHand"
              :aria-pressed="selectedCard === card"
              @focus="() => focusCard(card)"
              @blur="clearFocus"
              @click="() => chooseHand(card)"
            >
              {{ cardLabel(card) }}
            </button>
          </li>
        </ul>
      </section>

      <section :aria-label="t('game.regions.yourCollection')">
        <ul>
          <li
            v-for="card in selfCollection"
            :key="`self-col-${card}`"
          >
            {{ cardLabel(card) }}
          </li>
        </ul>
      </section>

      <section :aria-label="t('game.regions.opponentCollection')">
        <ul>
          <li
            v-for="card in opponentCollection"
            :key="`opp-col-${card}`"
          >
            {{ cardLabel(card) }}
          </li>
        </ul>
      </section>

      <section
        v-if="decisionIsPending && selfKey === activePlayerId"
        aria-label="Koi-Koi decision"
      >
        <button
          v-if="canCallKoikoi"
          type="button"
          data-koikoi
          @click="callKoikoiIfAllowed"
        >
          Koi-Koi
        </button>
        <button
          type="button"
          data-stop
          @click="callStop"
        >
          Stop
        </button>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CompletionEvent } from '~/components/play-area/CollectionArea.vue'
import { useCardDesign } from '~/composables/useCardDesign'
import { useCardHandler } from '~/composables/useCardHandler'
import {
  cardLabel,
  layoutTableCards,
  resolveTableCardSize,
  type CardPose,
} from '~/utils/nextTableLayout'
import {
  announceMove,
  applyMoveToDisplay,
  cloneDisplayState,
  motionDuration,
  stackedDeckState,
  type TableDisplayState,
} from '~/utils/nextTableMotion'
import type { GameMove } from '@hanafuda/rules'
import { checkAll, getCompleted, YAKU, type YakuName } from '~/utils/yaku'
import type { PlayerKey } from '~~/stores/playerStore'
import { useCardStore } from '~~/stores/cardStore'
import { useConfigStore } from '~~/stores/configStore'
import { useGameDataStore } from '~~/stores/gameDataStore'
import { usePlayerStore } from '~~/stores/playerStore'
import { useRulesStore } from '~~/stores/rulesStore'
import type { CardName } from '~/utils/cards'

const emit = defineEmits<{
  completed: [data: CompletionEvent]
}>()

const { t } = useI18n()
const board = ref<HTMLElement | null>(null)
const boardSize = reactive({ width: 900, height: 640, cardHeight: 96 })

const cs = useCardStore()
const ds = useGameDataStore()
const ps = usePlayerStore()
const config = useConfigStore()
const rules = useRulesStore()
const { selfKey, opponentKey } = useLocalPlayerPerspective()
const { canInteractLocalHand } = useLocalHandInteraction()
const { getCardUrl } = useCardDesign()
const { useSelectedCard, useMatchedCards, handleCardSelect, handlePlayerDiscard, useActions } =
  useCardHandler()
const { decisionIsPending, callKoikoi, callStop, stopIsCalled } = useDecisionHandler()
const { draw, matchOrDiscard, collect } = useActions()
const { errorOnTimeout } = useTimeout()

const selectedCard = useSelectedCard()
const matchedCards = useMatchedCards()
const autoOpponent = useState('opponent')
const focusedCard = ref<CardName | null>(null)
const focusedControl = ref<'discard' | null>(null)
const { busy, setBusy, waitForIdle } = useNextTableMotion()
const displayState = ref<TableDisplayState | null>(null)
const faceUpOverride = ref<Partial<Record<CardName, boolean>>>({})
const moveAnnouncement = ref('')
const reducedMotion = ref(false)
let seenMoves = 0
let processingMoves = false
let tableReady = false

const tableState = computed(() => displayState.value ?? rules.state)
const cardSize = computed(() =>
  resolveTableCardSize({
    width: boardSize.width,
    height: boardSize.height,
    cardHeight: boardSize.cardHeight,
  }),
)

const poses = computed(() => {
  if (!tableState.value) return []
  return layoutTableCards({
    width: boardSize.width,
    height: boardSize.height,
    cardHeight: boardSize.cardHeight,
    self: selfKey.value,
    state: tableState.value,
  }).map((pose) => ({
    ...pose,
    faceUp: faceUpOverride.value[pose.card] ?? pose.faceUp,
  }))
})

const selfHand = computed(() => tableState.value?.hands[selfKey.value] ?? [])
const opponentHand = computed(() => tableState.value?.hands[opponentKey.value] ?? [])
const fieldCards = computed(() => tableState.value?.field ?? [])
const selfCollection = computed(() => tableState.value?.collections[selfKey.value] ?? [])
const opponentCollection = computed(() => tableState.value?.collections[opponentKey.value] ?? [])
const activePlayerId = computed(() => ps.activePlayer.id)
const canCallKoikoi = computed(() => cs.handNotEmpty(activePlayerId.value))
const revealedCards = computed(() => {
  const state = tableState.value
  if (!state) return []
  const known = new Set<CardName>([
    ...fieldCards.value,
    ...selfHand.value,
    ...opponentHand.value,
    ...selfCollection.value,
    ...opponentCollection.value,
  ])
  const revealed: CardName[] = []
  for (const card of [...state.staged, state.selected, selectedCard.value]) {
    if (!card || known.has(card) || revealed.includes(card)) continue
    revealed.push(card)
  }
  return revealed
})

const canDiscard = computed(
  () =>
    !!selectedCard.value &&
    matchedCards.value.length === 0 &&
    ds.checkCurrentPhase('select') &&
    ps.players[selfKey.value].isActive &&
    !ds.inputLocked &&
    !busy.value,
)

const liveStatus = computed(() =>
  moveAnnouncement.value ? `${moveAnnouncement.value} ${turnStatus.value}` : turnStatus.value,
)

const turnStatus = computed(() => {
  if (ds.roundOver) return 'Round over'
  if (!ps.players[selfKey.value].isActive) return t('game.regions.opponentTurn')
  if (canInteractLocalHand.value) return `${t('game.regions.yourTurn')}. ${t('game.hints.selectCard')}`
  if (ds.checkCurrentPhase('draw')) {
    const drawn = selectedCard.value ?? tableState.value?.selected ?? null
    if (drawn && matchedCards.value.length === 2) {
      return `${t('game.regions.yourTurn')}. Drew ${cardLabel(drawn)}. Choose a match.`
    }
    if (drawn) return `${t('game.regions.yourTurn')}. Drew ${cardLabel(drawn)}.`
    return `${t('game.regions.yourTurn')}. Drawing.`
  }
  return t('game.regions.yourTurn')
})

const cardStyle = (pose: CardPose) => ({
  width: `${cardSize.value.width}px`,
  height: `${cardSize.value.height}px`,
  transform: `translate(${pose.x}px, ${pose.y}px)`,
  zIndex: canActivate(pose) ? pose.z + 40 : pose.z,
})

const focusCard = (card: CardName) => {
  focusedCard.value = card
  focusedControl.value = null
}

const clearFocus = () => {
  focusedCard.value = null
  focusedControl.value = null
}

const callKoikoiIfAllowed = () => {
  if (!canCallKoikoi.value) return
  callKoikoi()
}

const canChooseField = (card: CardName) =>
  !!selectedCard.value &&
  matchedCards.value.includes(card) &&
  (ds.checkCurrentPhase('select') || ds.checkCurrentPhase('draw')) &&
  ps.players[selfKey.value].isActive &&
  !busy.value

const canActivate = (pose: CardPose) => {
  if (busy.value) return false
  if (pose.zone === 'hand-self') return canInteractLocalHand.value
  if (pose.zone === 'field') return canChooseField(pose.card)
  return false
}

const chooseHand = (card: CardName) => {
  if (busy.value || !canInteractLocalHand.value) return
  handleCardSelect(card)
}

const chooseField = (card: CardName) => {
  if (!canChooseField(card)) return
  handleCardSelect(card)
}

const activate = (pose: CardPose) => {
  if (pose.zone === 'hand-self') chooseHand(pose.card)
  if (pose.zone === 'field') chooseField(pose.card)
}

const discardSelected = async () => {
  if (!canDiscard.value) return
  await handlePlayerDiscard()
  await waitForIdle()
  if (!ds.roundOver) ds.nextPhase()
}

const layoutFor = (state: TableDisplayState) =>
  layoutTableCards({
    width: boardSize.width,
    height: boardSize.height,
    cardHeight: boardSize.cardHeight,
    self: selfKey.value,
    state,
  })

const flipCards = async (
  fromPoses: CardPose[],
  toPoses: CardPose[],
  options: { deal?: boolean; flipCard?: CardName | null } = {},
) => {
  const root = board.value
  if (!root) return
  const duration = motionDuration(reducedMotion.value, options.deal)
  const fromByCard = new Map(fromPoses.map((pose) => [pose.card, pose]))
  const animations: Promise<unknown>[] = []

  for (const pose of toPoses) {
    const prev = fromByCard.get(pose.card)
    const el = root.querySelector<HTMLElement>(`[data-card="${pose.card}"]`)
    if (!prev || !el) continue
    const moved = prev.x !== pose.x || prev.y !== pose.y
    const flipped = options.flipCard === pose.card || prev.faceUp !== pose.faceUp
    if (!moved && !flipped) continue

    if (options.flipCard === pose.card) faceUpOverride.value[pose.card] = false
    const turn = options.flipCard === pose.card || (!prev.faceUp && pose.faceUp)
    const frames = reducedMotion.value
      ? [
          { opacity: 0.35, transform: `translate(${prev.x}px, ${prev.y}px)` },
          { opacity: 1, transform: `translate(${pose.x}px, ${pose.y}px)` },
        ]
      : turn
        ? [
            { transform: `translate(${prev.x}px, ${prev.y}px) rotateY(0deg)` },
            {
              transform: `translate(${(prev.x + pose.x) / 2}px, ${(prev.y + pose.y) / 2}px) rotateY(90deg)`,
              offset: 0.5,
            },
            { transform: `translate(${pose.x}px, ${pose.y}px) rotateY(0deg)` },
          ]
        : [
            { transform: `translate(${prev.x}px, ${prev.y}px)` },
            { transform: `translate(${pose.x}px, ${pose.y}px)` },
          ]

    if (turn) {
      window.setTimeout(() => {
        faceUpOverride.value[pose.card] = pose.faceUp
      }, duration / 2)
    }

    const animation = el.animate(frames, {
      duration,
      easing: 'ease-out',
      fill: 'forwards',
    })
    animations.push(
      Promise.race([
        animation.finished.then(() => animation),
        new Promise<Animation>((resolve) => {
          window.setTimeout(() => resolve(animation), duration + 120)
        }),
      ]),
    )
  }

  const running = (await Promise.all(animations)) as Animation[]
  faceUpOverride.value = {}
  return running
}

const presentMove = async (move: GameMove) => {
  if (!displayState.value || !rules.state) return
  const next = applyMoveToDisplay(displayState.value, move, rules.state)
  const fromPoses = layoutFor(displayState.value)
  const toPoses = layoutFor(next)
  const flipCard = move.type === 'draw-from-deck' ? (move.cards?.[0] ?? null) : null
  const running = await flipCards(fromPoses, toPoses, { deal: move.type === 'deal', flipCard })
  displayState.value = next
  await nextTick()
  for (const animation of running ?? []) animation.cancel()
  const announcement = announceMove(move)
  if (announcement) moveAnnouncement.value = announcement
}

const boardHasCards = (state: TableDisplayState) =>
  state.hands.p1.length +
    state.hands.p2.length +
    state.field.length +
    state.collections.p1.length +
    state.collections.p2.length >
  0

const processMoves = async () => {
  if (!tableReady || processingMoves) return
  processingMoves = true
  setBusy(true)
  try {
    while (seenMoves < rules.moveHistory.length) {
      const move = rules.moveHistory[seenMoves]
      seenMoves += 1
      if (move) await presentMove(move)
    }
    if (rules.state) displayState.value = cloneDisplayState(rules.state)
  } finally {
    processingMoves = false
    setBusy(false)
    if (seenMoves < rules.moveHistory.length) void processMoves()
  }
}

const measure = () => {
  const el = board.value
  if (!el) return
  boardSize.width = el.clientWidth
  boardSize.height = el.clientHeight
  const raw = getComputedStyle(el).getPropertyValue('--card-height').trim()
  const parsed = Number.parseFloat(raw)
  boardSize.cardHeight = Number.isFinite(parsed) && parsed > 0 ? parsed : el.clientWidth < 520 ? 64 : 96
}

const selectMatchFromField = async () => {
  while (selectedCard.value) {
    if (ds.roundOver || ds.gameOver) break
    await sleep()
  }
}

const playDrawPhase = async () => {
  if (ds.roundOver) return
  await waitForIdle()
  if (ds.roundOver) return
  draw()
  await waitForIdle()
  if (ds.roundOver) return
  if (matchedCards.value.length === 2) {
    await errorOnTimeout(selectMatchFromField, 30000, 'match-on-draw', {
      startMsg: 'Awaiting match selection...',
      callback: ds.endRound,
      endMsg: 'Resetting...',
    })()
  } else {
    matchOrDiscard()
  }
  await waitForIdle()
  if (ds.roundOver) return
  collect()
  rules.syncFromStores()
  await waitForIdle()
  while (decisionIsPending.value) {
    await sleep()
  }
  if (stopIsCalled.value && ds.getCurrent.result) {
    ds.endRound()
    return
  }
  if (ds.roundOver) return
  ds.nextPhase()
}

const isDrawPhase = computed(
  () => ds.checkCurrentPhase('draw') && ps.players[selfKey.value].isActive,
)

watch(isDrawPhase, () => {
  if (isDrawPhase.value && autoOpponent.value && ps.players[selfKey.value].isActive) {
    void playDrawPhase()
  }
})

const lastCompleted: Record<PlayerKey, Set<string>> = {
  p1: new Set(),
  p2: new Set(),
}

const tagCompleted = (player: PlayerKey, yakuList: YakuName[]) =>
  yakuList.map((yaku) => {
    if (yaku === 'kasu' || yaku === 'tan-zaku' || yaku === 'tane-zaku') {
      const extra = YAKU[yaku].find(cs.collection[player]).length - YAKU[yaku].numRequired
      return `${yaku}+${extra}`
    }
    return yaku
  })

const checkPlayerYaku = (player: PlayerKey) => {
  if (ds.roundOver) return
  config.applyWildCardOption()
  const collection = cs.collection[player]
  const { score, completed } = checkAll(collection, config.allowViewingsYaku === 'none')
  const newCompleted = config.applyViewingsOption(completed)
  const tagged = tagCompleted(player, newCompleted)
  if (!tagged.length || tagged.every((name) => lastCompleted[player].has(name))) return
  lastCompleted[player] = new Set(tagged)
  emit('completed', {
    player,
    score: config.applyDoubleScoreOption(score),
    completedYaku: getCompleted(collection, newCompleted),
  })
}

watch(
  () => [...cs.collection.p1].join(','),
  () => checkPlayerYaku('p1'),
)
watch(
  () => [...cs.collection.p2].join(','),
  () => checkPlayerYaku('p2'),
)

watch(
  () => ds.roundOver,
  (over) => {
    if (!over) return
    lastCompleted.p1.clear()
    lastCompleted.p2.clear()
  },
)

watch(
  () => rules.moveHistory.length,
  (length) => {
    if (length < seenMoves) {
      seenMoves = 0
      displayState.value = stackedDeckState()
    }
    void processMoves()
  },
  { flush: 'sync' },
)

watch(
  () => rules.state,
  (state) => {
    if (!tableReady || !state || rules.moveHistory.length > 0 || busy.value) return
    if (boardHasCards(state)) displayState.value = cloneDisplayState(state)
  },
)

onMounted(() => {
  measure()
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!rules.state) rules.syncFromStores()
  const history = rules.moveHistory
  const freshDeal = history.length === 1 && history[0]?.type === 'deal'
  const resumedBoard = history.length === 0 && !!rules.state && boardHasCards(rules.state)
  displayState.value = resumedBoard
    ? cloneDisplayState(rules.state!)
    : freshDeal || history.length === 0
      ? stackedDeckState()
      : rules.state
        ? cloneDisplayState(rules.state)
        : stackedDeckState()
  seenMoves = freshDeal || history.length === 0 ? 0 : history.length
  tableReady = true
  if (freshDeal || history.length > 0) void processMoves()
  const observer = new ResizeObserver(() => measure())
  if (board.value) observer.observe(board.value)
  onBeforeUnmount(() => observer.disconnect())
})
</script>

<style scoped>
.motion-card {
  transition: none;
  transform-style: preserve-3d;
  will-change: transform, opacity;
}
</style>
