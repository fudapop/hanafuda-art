<template>
  <div class="relative">
    <!--
      Always mounted. Removing it with v-if grew the hand row of the fixed
      board grid and the field above it shifted. Opacity hides the line
      without changing that row. Short screens overlay it (global.css).
    -->
    <p
      class="turn-hint-slot relative z-10 mb-1 mx-auto grid max-w-3/4 text-center text-sm text-text/70 pointer-events-none select-none"
    >
      <!--
        Both lines stay mounted in one grid cell. Swapping the text, or
        adding a second row, changes the hand-row height and shifts the field.
      -->
      <span
        class="turn-hint col-start-1 row-start-1"
        data-turn-cue="yours"
        :class="{ 'is-shown': awaitingSelection }"
        :aria-hidden="awaitingSelection ? undefined : true"
      >
        {{ t('game.regions.yourTurn') }} &mdash; {{ t('game.hints.selectCard') }}
      </span>
      <span
        class="turn-hint col-start-1 row-start-1"
        data-turn-cue="opponent"
        :class="{ 'is-shown': opponentTurn }"
        :aria-hidden="opponentTurn ? undefined : true"
      >
        {{ t('game.regions.opponentTurn') }}
      </span>
    </p>
    <ul
      :role="id === selfKey ? 'listbox' : 'list'"
      :aria-label="t(id === selfKey ? 'game.regions.yourHand' : 'game.regions.opponentHand')"
      :aria-disabled="interactive ? undefined : 'true'"
      class="h-full mx-auto w-max isolate"
    >
      <li
        v-for="(card, index) in displayedCards.filter((card) => card)"
        :key="index"
        class="relative inline-flex -ml-4 transition-all duration-300 origin-center first:ml-0 pointer-events-auto"
      >
        <Transition
          appear
          mode="out-in"
          enter-active-class="duration-300 ease-out"
          enter-from-class="opacity-0 motion-safe:-translate-x-1"
          enter-to-class="opacity-100"
          leave-active-class="duration-200 ease-in"
          leave-from-class="opacity-100"
          leave-to-class="opacity-0 motion-safe:translate-x-1"
        >
          <div
            v-if="card"
            :role="id === selfKey ? 'option' : 'listitem'"
            :aria-selected="id === selfKey ? selectedCard === card : undefined"
            :aria-disabled="interactive ? undefined : 'true'"
            :class="{
              'card drop-shadow-md overflow-hidden transition-transform relative origin-bottom': true,
              'cursor-pointer': interactive,
              'cursor-default': !interactive,
              'drop-shadow-xl -translate-y-2 z-20': matchedCards?.includes(card),
              'scale-105 -translate-y-4 drop-shadow-xl z-10': selectedCard === card,
              'pointer-events-none staged': cs.staged.has(card),
              '-translate-y-2 after:absolute after:inset-0 after:w-full after:h-full after:border-4 after:border-indigo-400 dark:after:border-yellow-200 after:rounded-[inherit] after:animate-pulse':
                showMatchHint(card),
            }"
            :title="card.replace(/-\d?/g, ' ')"
            @click="() => handleClick(card)"
          >
            <template v-if="useConfigStore().cardLabels">
              <CardLabel :card="card" />
            </template>
            <CardImage
              :src="getCardUrl(card)!"
              :card="card"
            />
          </div>
        </Transition>
        <Icon
          v-if="selectedCard === card"
          name="mdi:chevron-down"
          class="absolute inset-x-0 w-5 h-5 mx-auto -top-12 text-text"
          aria-hidden
        />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { useCardDesign } from '~/composables/useCardDesign'
import type { CardName } from '~/utils/cards'
import { useCardStore } from '~~/stores/cardStore'
import { useConfigStore } from '~~/stores/configStore'
import { useGameDataStore } from '~~/stores/gameDataStore'
import { type PlayerKey, usePlayerStore } from '~~/stores/playerStore'

const { t } = useI18n()

const props = defineProps<{ id: PlayerKey; canInteract?: boolean }>()
const id = props.id
const interactive = computed(() => props.canInteract === true)

const displayedCards: (CardName | undefined)[] = reactive(Array(8))

// Get selected card state for dynamic spread control
const { useSelectedCard } = useCardHandler()
const selectedCard = useSelectedCard()

const ps = usePlayerStore()
const ds = useGameDataStore()
const cs = useCardStore()
const hand = computed(() => cs.hand[id])

const placeCard = (cardName: CardName) => {
  const emptySlot = displayedCards.findIndex((card) => !card)
  displayedCards[emptySlot] = cardName
}

const removeCard = (cardName: CardName) => {
  const index = displayedCards.indexOf(cardName)
  if (index >= 0) displayedCards[index] = undefined
}

const updateDisplayedCards = () => {
  for (const card of displayedCards) {
    if (!card) continue
    if (!hand.value.has(card)) {
      removeCard(card)
    }
  }
  for (const card of hand.value) {
    if (!displayedCards.includes(card)) {
      placeCard(card)
    }
  }
}

const { getCardUrl } = useCardDesign()

const { useMatchedCards, matchExists, handleCardSelect } = useCardHandler()
const { selfKey } = useLocalPlayerPerspective()

const matchedCards = useMatchedCards()

const showMatchHint = computed(
  () => (card: CardName) =>
    // Only show hints on the local player's hand, when a tap will be accepted
    interactive.value && (matchExists(card) as CardName[]).length,
)

// Prompt the player to select a card when it's their turn and nothing is selected yet
const awaitingSelection = computed(() => interactive.value && !selectedCard.value)

// Stays up for the whole opponent turn, including their draw and collect.
const opponentTurn = computed(
  () =>
    id === selfKey.value && !ps.players[selfKey.value].isActive && !ds.roundOver && !ds.gameOver,
)

const handleClick = (card: CardName) => {
  // Final guard: only allow interaction when parent says this hand can interact
  if (!interactive.value) return
  handleCardSelect(card)
}

const cleanupHand = watch(
  hand,
  () => {
    updateDisplayedCards()
  },
  { deep: true },
)

onMounted(() => {
  updateDisplayedCards()
})

onUnmounted(() => {
  cleanupHand()
})
</script>

<style scoped>
.turn-hint {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 200ms ease-in,
    visibility 0s linear 200ms;
}

.turn-hint.is-shown {
  opacity: 1;
  visibility: visible;
  transition:
    opacity 300ms ease-out,
    visibility 0s linear;
}

@media (prefers-reduced-motion: reduce) {
  .turn-hint,
  .turn-hint.is-shown {
    transition: none;
  }
}
</style>
