/**
 * Seeded deal for a koi-koi round, including field-teyaku redeals and
 * hand-teyaku instant wins.
 */

import { DECK, type CardName } from './cards'
import { createRng, rngFromState, shuffleWith } from './rng'
import { scoreMatch } from './scoring'
import {
  DEFAULT_OPTIONS,
  type GameMove,
  type GameOptions,
  type GameState,
  type PlayerKey,
} from './types'
import { checkForWin, updateTsukiFuda, YAKU } from './yaku'

function otherPlayer(player: PlayerKey): PlayerKey {
  return player === 'p1' ? 'p2' : 'p1'
}

function applyWild(wild: boolean) {
  const plains = YAKU.kasu.cards
  const included = plains.includes('kiku-ni-sakazuki')
  if (wild && !included) plains.push('kiku-ni-sakazuki')
  if (!wild && included) plains.splice(plains.indexOf('kiku-ni-sakazuki'), 1)
}

function emptyHands(): Record<PlayerKey, CardName[]> {
  return { p1: [], p2: [] }
}

function dealFromShuffled(deck: CardName[]) {
  return {
    hands: {
      p1: deck.slice(0, 8),
      p2: deck.slice(8, 16),
    } as Record<PlayerKey, CardName[]>,
    field: deck.slice(16, 24),
    deck: deck.slice(24),
  }
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    options: { ...state.options },
    hands: { p1: [...state.hands.p1], p2: [...state.hands.p2] },
    field: [...state.field],
    deck: [...state.deck],
    collections: { p1: [...state.collections.p1], p2: [...state.collections.p2] },
    staged: [...state.staged],
    lastCompleted: { p1: [...state.lastCompleted.p1], p2: [...state.lastCompleted.p2] },
    pendingResult: state.pendingResult
      ? {
          ...state.pendingResult,
          completedYaku: state.pendingResult.completedYaku?.map((yaku) => ({
            ...yaku,
            cards: [...yaku.cards],
          })),
        }
      : null,
    roundHistory: state.roundHistory.map((result) => ({
      ...result,
      completedYaku: result.completedYaku?.map((yaku) => ({ ...yaku, cards: [...yaku.cards] })),
    })),
    scores: { ...state.scores },
  }
}

/**
 * Deal a round from the current RNG, redealing while the field is teshi or kuttsuki.
 *
 * @param state - Game state whose RNG and options are used
 * @returns Next state and deal / redeal / instant-win moves
 */
export function dealRound(state: GameState): { state: GameState; moves: GameMove[] } {
  const next = cloneState(state)
  const moves: GameMove[] = []
  const rng = rngFromState(next.rngState)

  applyWild(next.options.wild)
  updateTsukiFuda(next.options.rounds === 12 ? next.round : 0)

  let dealt = dealFromShuffled(shuffleWith([...DECK], rng.next))
  let fieldWin = checkForWin(new Set(dealt.field))
  let redeals = 0
  while (fieldWin && redeals < 20) {
    moves.push({
      type: 'redeal',
      reason: `field-${fieldWin.name}`,
      cards: [...dealt.field],
    })
    dealt = dealFromShuffled(shuffleWith([...DECK], rng.next))
    fieldWin = checkForWin(new Set(dealt.field))
    redeals++
  }
  next.rngState = rng.state

  next.hands = { p1: [...dealt.hands.p1], p2: [...dealt.hands.p2] }
  next.field = [...dealt.field]
  next.deck = [...dealt.deck]
  next.collections = emptyHands()
  next.staged = []
  next.selected = null
  next.selectedFrom = null
  next.bonusMultiplier = 1
  next.koikoiCalled = false
  next.stopped = false
  next.lastCompleted = { p1: [], p2: [] }
  next.pendingResult = null
  next.roundOver = false
  next.phase = 'select'
  next.turn = 1
  next.activePlayer = next.dealer

  moves.push({
    type: 'deal',
    cards: [...next.hands.p1, ...next.hands.p2, ...next.field, ...next.deck],
  })

  const order: PlayerKey[] = [next.dealer, otherPlayer(next.dealer)]
  for (const player of order) {
    const completed = checkForWin(new Set(next.hands[player]))
    if (!completed) continue
    const cards = [...completed.cards]
    next.hands[player] = next.hands[player].filter((card) => !cards.includes(card))
    next.collections[player].push(...cards)
    moves.push({
      type: 'capture-to-collection',
      player,
      cards,
      from: `hand.${player}`,
      to: `collection.${player}`,
    })
    const result = {
      round: next.round,
      winner: player,
      score: completed.points,
      completedYaku: [completed],
      reason: completed.name,
    }
    next.pendingResult = result
    next.roundHistory[next.round - 1] = result
    next.scores = scoreMatch(next.roundHistory, next.options.rounds)
    next.roundOver = true
    next.phase = next.round >= next.options.rounds || next.scores.p1 === 0 || next.scores.p2 === 0
      ? 'game-over'
      : 'round-over'
    next.gameOver = next.phase === 'game-over'
    moves.push({
      type: 'yaku-completed',
      player,
      yaku: [completed.name],
      score: completed.points,
      cards,
    })
    moves.push({
      type: 'round-end',
      winner: player,
      score: completed.points,
      reason: completed.name,
    })
    break
  }

  return { state: next, moves }
}

/**
 * Start a seeded match and deal the first round.
 *
 * @param seed - RNG seed
 * @param options - Rule options; defaults match the live config store
 * @returns Initial state after the opening deal, plus deal moves
 */
export function deal(
  seed: number,
  options: Partial<GameOptions> = {},
): { state: GameState; moves: GameMove[] } {
  const rng = createRng(seed)
  const merged: GameOptions = { ...DEFAULT_OPTIONS, ...options }
  const state: GameState = {
    seed,
    rngState: rng.state,
    options: merged,
    round: 1,
    turn: 1,
    phase: 'select',
    dealer: 'p1',
    activePlayer: 'p1',
    hands: emptyHands(),
    field: [],
    deck: [],
    collections: emptyHands(),
    staged: [],
    selected: null,
    selectedFrom: null,
    bonusMultiplier: 1,
    koikoiCalled: false,
    stopped: false,
    lastCompleted: { p1: [], p2: [] },
    pendingResult: null,
    roundHistory: [],
    scores: scoreMatch([], merged.rounds),
    roundOver: false,
    gameOver: false,
  }
  return dealRound(state)
}

export { cloneState }
