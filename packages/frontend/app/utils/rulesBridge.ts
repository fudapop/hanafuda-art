/**
 * Bridge between the live Pinia table and `@hanafuda/rules`.
 *
 * Single-player actions are applied with `applyAction` so later table work can
 * animate from the returned `moves`. The current table still presents cards
 * through the existing stores (staged captures, select / draw / collect).
 * Saves keep Japanese card names; this module rebuilds a rules state from
 * those stores when a round starts or an old save is loaded.
 */

import {
  applyAction,
  applyViewingsOption,
  checkAll,
  matchByMonth,
  scoreMatch,
  tagCompletedYaku,
  updateTsukiFuda,
  type CardName,
  type GameAction,
  type GameMove,
  type GameOptions,
  type GamePhase,
  type GameState,
  type PlayerKey,
} from '@hanafuda/rules'
import { useCardStore } from '~~/stores/cardStore'
import { useConfigStore } from '~~/stores/configStore'
import { useGameDataStore } from '~~/stores/gameDataStore'
import { usePlayerStore } from '~~/stores/playerStore'

export type RulesApplyResult = {
  state: GameState
  moves: GameMove[]
}

function withoutCards(cards: Iterable<CardName>, remove: Set<CardName>): CardName[] {
  return [...cards].filter((card) => !remove.has(card))
}

function currentOptions(): GameOptions {
  const config = useConfigStore()
  return {
    rounds: config.maxRounds,
    viewings: config.allowViewingsYaku,
    double: config.doubleScoreOverSeven,
    wild: config.sakeIsWildCard,
  }
}

function completedTags(player: PlayerKey, options: GameOptions): string[] {
  const cs = useCardStore()
  const collection = cs.collection[player]
  updateTsukiFuda(options.rounds === 12 ? useGameDataStore().roundCounter : 0)
  const { completed } = checkAll(collection, options.viewings === 'none')
  return tagCompletedYaku(applyViewingsOption(completed, options.viewings), collection)
}

function mapPhase(args: {
  roundOver: boolean
  gameOver: boolean
  uiPhase: string
  selected: CardName | null
  selectedInHand: boolean
  selectedInDeck: boolean
  field: CardName[]
  staged: Set<CardName>
  decision: string | null
}): { phase: GamePhase; selectedFrom: GameState['selectedFrom'] } {
  if (args.gameOver) return { phase: 'game-over', selectedFrom: null }
  if (args.roundOver) return { phase: 'round-over', selectedFrom: null }
  if (args.decision === 'pending') return { phase: 'decision', selectedFrom: null }

  const openField = args.field.filter((card) => !args.staged.has(card))
  if (args.selected && args.selectedInHand && matchByMonth(openField, args.selected).length === 2) {
    return { phase: 'match-hand', selectedFrom: 'hand' }
  }
  if (args.uiPhase === 'draw' && args.selected && args.selectedInDeck) {
    if (matchByMonth(openField, args.selected).length === 2) {
      return { phase: 'match-draw', selectedFrom: 'deck' }
    }
    return { phase: 'draw', selectedFrom: 'deck' }
  }
  if (args.uiPhase === 'draw' || args.uiPhase === 'collect') {
    return { phase: 'draw', selectedFrom: null }
  }
  return { phase: 'select', selectedFrom: null }
}

/**
 * Rebuild a serializable rules state from the current Pinia stores.
 *
 * Staged cards are still in the hand or field on the live table, so they are
 * treated as already captured by the active player. A drawn card that is only
 * revealed stays in the deck until the table resolves it.
 *
 * @returns Rules state matching the current table
 */
export function hydrateRulesStateFromStores(): GameState {
  const cs = useCardStore()
  const ds = useGameDataStore()
  const ps = usePlayerStore()
  const options = currentOptions()
  const selected = useState<CardName | null>('selected', () => null).value
  const decision = useState<string | null>('decision', () => null).value
  const staged = new Set(cs.staged)
  const activePlayer = ps.activePlayer.id
  const captured = new Set<CardName>([
    ...cs.collection.p1,
    ...cs.collection.p2,
    ...staged,
  ])

  const hands = {
    p1: withoutCards(cs.hand.p1, captured),
    p2: withoutCards(cs.hand.p2, captured),
  }
  const field = withoutCards(cs.field, captured)
  const deck = withoutCards(cs.deck, captured)
  const collections = {
    p1: [...cs.collection.p1],
    p2: [...cs.collection.p2],
  }
  if (staged.size) {
    collections[activePlayer].push(...staged)
  }

  const selectedInHand = !!selected && cs.hand[activePlayer].has(selected)
  const selectedInDeck = !!selected && cs.deck.has(selected)
  const { phase, selectedFrom } = mapPhase({
    roundOver: ds.roundOver,
    gameOver: ds.gameOver,
    uiPhase: ds.turnPhase,
    selected,
    selectedInHand,
    selectedInDeck,
    field: [...cs.field],
    staged,
    decision,
  })

  const roundHistory = ds.roundHistory.map((result, index) => ({
    round: result.round ?? index + 1,
    winner: result.winner,
    score: result.score,
    completedYaku: result.completedYaku,
  }))

  const pending =
    phase === 'decision' && ds.getCurrent.result
      ? {
          round: ds.roundCounter,
          winner: ds.getCurrent.result.winner,
          score: ds.getCurrent.result.score,
          completedYaku: ds.getCurrent.result.completedYaku,
        }
      : null

  return {
    seed: 1,
    rngState: 1,
    options,
    round: ds.roundCounter,
    turn: ds.turnCounter,
    phase,
    dealer: ps.dealer.id,
    activePlayer,
    hands,
    field,
    deck,
    collections,
    staged: [],
    selected: phase === 'match-hand' || phase === 'match-draw' ? selected : null,
    selectedFrom,
    bonusMultiplier: ps.bonusMultiplier,
    koikoiCalled: ps.bonusMultiplier > 1,
    stopped: decision === 'stop',
    lastCompleted: {
      p1: completedTags('p1', options),
      p2: completedTags('p2', options),
    },
    pendingResult: pending,
    roundHistory,
    scores: scoreMatch(roundHistory, options.rounds),
    roundOver: ds.roundOver,
    gameOver: ds.gameOver,
  }
}

/**
 * Apply one rules action, returning null when the live table is in a shape
 * the engine cannot accept (legacy tests, mid-presentation, multiplayer).
 *
 * @param state - Current rules state
 * @param action - Play, draw, match, decide, or next-round
 * @returns Next state and moves, or null if the action is illegal
 */
export function tryApplyAction(state: GameState, action: GameAction): RulesApplyResult | null {
  try {
    return applyAction(state, action)
  } catch (error) {
    if (import.meta.dev) {
      console.debug('[rulesBridge] applyAction skipped', action, error)
    }
    return null
  }
}

/**
 * Draw a specific revealed card when it is still in the deck but is not the
 * engine's next card. Used only to keep the rules snapshot aligned.
 *
 * @param state - Hydrated state in the draw phase
 * @param drawn - Card the table revealed
 * @returns Next state and moves, or null
 */
export function tryDrawRevealed(state: GameState, drawn: CardName): RulesApplyResult | null {
  if (state.phase !== 'draw') return null
  if (state.deck[0] === drawn) return tryApplyAction(state, { type: 'draw' })
  const index = state.deck.indexOf(drawn)
  if (index < 0) return null
  const aligned: GameState = {
    ...state,
    deck: [drawn, ...state.deck.filter((card) => card !== drawn)],
    hands: { p1: [...state.hands.p1], p2: [...state.hands.p2] },
    field: [...state.field],
    collections: { p1: [...state.collections.p1], p2: [...state.collections.p2] },
  }
  return tryApplyAction(aligned, { type: 'draw' })
}

export function dealMovesFromStores(): GameMove[] {
  const cs = useCardStore()
  return [
    {
      type: 'deal',
      cards: [...cs.hand.p1, ...cs.hand.p2, ...cs.field, ...cs.deck],
    },
  ]
}
