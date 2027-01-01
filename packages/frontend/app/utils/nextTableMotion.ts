/**
 * Motion helpers for the next table.
 *
 * Card elements stay mounted. Each rules move updates a display snapshot, and
 * the table animates from the previous poses to the next poses with transform
 * and opacity only.
 */

import { DECK, type CardName } from '~/utils/cards'
import type { GameMove, GameState, PlayerKey } from '@hanafuda/rules'

export type TableDisplayState = Pick<
  GameState,
  'hands' | 'field' | 'deck' | 'collections' | 'staged' | 'selected'
>

export const NEXT_TABLE_MOVE_MS = 320
export const NEXT_TABLE_DEAL_MS = 220
export const NEXT_TABLE_REDUCED_MS = 80

/**
 * Copy the zones the table lays out.
 *
 * @param state - Rules or display zones
 * @returns Independent zone arrays
 * @throws Never.
 */
export function cloneDisplayState(state: TableDisplayState): TableDisplayState {
  return {
    hands: { p1: [...state.hands.p1], p2: [...state.hands.p2] },
    field: [...state.field],
    deck: [...state.deck],
    collections: { p1: [...state.collections.p1], p2: [...state.collections.p2] },
    staged: [...state.staged],
    selected: state.selected,
  }
}

/**
 * Stack every card on the deck before the deal animation.
 *
 * @returns Display zones with the full deck and empty hands, field, and collections
 * @throws Never.
 */
export function stackedDeckState(): TableDisplayState {
  return {
    hands: { p1: [], p2: [] },
    field: [],
    deck: [...DECK],
    collections: { p1: [], p2: [] },
    staged: [],
    selected: null,
  }
}

function removeCard(cards: CardName[], card: CardName) {
  const index = cards.indexOf(card)
  if (index >= 0) cards.splice(index, 1)
}

function removeEverywhere(state: TableDisplayState, card: CardName) {
  removeCard(state.hands.p1, card)
  removeCard(state.hands.p2, card)
  removeCard(state.field, card)
  removeCard(state.deck, card)
  removeCard(state.collections.p1, card)
  removeCard(state.collections.p2, card)
  removeCard(state.staged, card)
  if (state.selected === card) state.selected = null
}

function playerFromZone(zone: GameMove['from'], fallback: PlayerKey): PlayerKey {
  if (zone === 'hand.p2' || zone === 'collection.p2') return 'p2'
  if (zone === 'hand.p1' || zone === 'collection.p1') return 'p1'
  return fallback
}

/**
 * Apply one rules move to the display snapshot the table is showing.
 *
 * @param current - Zones currently on screen
 * @param move - Rules move to present
 * @param target - Rules state after the latest action, used for the deal
 * @returns Next display zones
 * @throws Never.
 */
export function applyMoveToDisplay(
  current: TableDisplayState,
  move: GameMove,
  target: TableDisplayState,
): TableDisplayState {
  if (move.type === 'deal') return cloneDisplayState(target)

  const next = cloneDisplayState(current)
  const cards = move.cards ?? []
  const player = move.player ?? playerFromZone(move.from, 'p1')

  if (move.type === 'play-from-hand') {
    for (const card of cards) {
      removeCard(next.hands[player], card)
      if (move.to === 'field') next.field.push(card)
      else {
        next.staged.push(card)
        next.selected = card
      }
    }
    return next
  }

  if (move.type === 'draw-from-deck') {
    for (const card of cards) {
      removeCard(next.deck, card)
      next.selected = card
      if (!next.staged.includes(card)) next.staged.push(card)
    }
    return next
  }

  if (move.type === 'discard') {
    for (const card of cards) {
      removeEverywhere(next, card)
      next.field.push(card)
    }
    return next
  }

  if (move.type === 'match') {
    for (const card of cards) {
      removeEverywhere(next, card)
      if (!next.staged.includes(card)) next.staged.push(card)
    }
    next.selected = null
    return next
  }

  if (move.type === 'capture-to-collection') {
    for (const card of cards) {
      removeEverywhere(next, card)
      next.collections[player].push(card)
    }
    next.selected = null
    return next
  }

  return next
}

/**
 * Short announcement for a completed table move.
 *
 * @param move - Rules move that just finished animating
 * @returns Status text for the screen-reader live region, or empty when the move is silent
 * @throws Never.
 */
export function announceMove(move: GameMove): string {
  const cards = (move.cards ?? []).map((card) => card.replace(/-/g, ' ')).join(', ')
  switch (move.type) {
    case 'deal':
      return 'Cards dealt.'
    case 'play-from-hand':
      return cards ? `Played ${cards}.` : ''
    case 'draw-from-deck':
      return cards ? `Drew ${cards}.` : ''
    case 'discard':
      return cards ? `Discarded ${cards}.` : ''
    case 'match':
      return cards ? `Matched ${cards}.` : ''
    case 'capture-to-collection':
      return cards ? `Captured ${cards}.` : ''
    case 'koi-koi-decision':
      return move.choice === 'stop' ? 'Stopped.' : 'Koi-Koi.'
    default:
      return ''
  }
}

/**
 * Animation duration for the current motion preference.
 *
 * @param reduced - Whether the player prefers reduced motion
 * @param deal - Whether this step is the round deal
 * @returns Duration in milliseconds
 * @throws Never.
 */
export function motionDuration(reduced: boolean, deal = false): number {
  if (reduced) return NEXT_TABLE_REDUCED_MS
  return deal ? NEXT_TABLE_DEAL_MS : NEXT_TABLE_MOVE_MS
}
