<template>
  <div
    ref="board"
    class="board-fit relative isolate z-0 h-full min-h-0 min-w-0 overflow-hidden"
    data-next-table
    data-board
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
      <p aria-live="polite">{{ turnStatus }}</p>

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
              :disabled="!canInteractLocalHand"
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

const tableState = computed(() => rules.state)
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
  })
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
    !ds.inputLocked,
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
  zIndex: pose.z,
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
  ps.players[selfKey.value].isActive

const canActivate = (pose: CardPose) => {
  if (pose.zone === 'hand-self') return canInteractLocalHand.value
  if (pose.zone === 'field') return canChooseField(pose.card)
  return false
}

const chooseHand = (card: CardName) => {
  if (!canInteractLocalHand.value) return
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
  if (!ds.roundOver) ds.nextPhase()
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
  draw()
  await sleep()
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
  await sleep()
  if (ds.roundOver) return
  collect()
  rules.syncFromStores()
  await sleep()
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

onMounted(() => {
  measure()
  rules.syncFromStores()
  const observer = new ResizeObserver(() => measure())
  if (board.value) observer.observe(board.value)
  onBeforeUnmount(() => observer.disconnect())
})
</script>

<style scoped>
.motion-card {
  transition: none;
  will-change: transform;
}
</style>
