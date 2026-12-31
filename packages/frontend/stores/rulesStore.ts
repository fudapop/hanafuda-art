/**
 * @fileoverview Single-player rules session.
 *
 * Holds the `@hanafuda/rules` state and the latest `moves` list so a later
 * table can animate deal, play, draw, and capture. The current table still
 * reads card positions from `cardStore`. Multiplayer does not use this store.
 *
 * @example
 * ```typescript
 * const rules = useRulesStore()
 * rules.syncFromStores()
 * rules.apply({ type: 'play', card: 'matsu-ni-tsuru' })
 * console.log(rules.lastMoves)
 * ```
 */

import { defineStore } from 'pinia'
import type { GameAction, GameMove, GameState } from '@hanafuda/rules'
import {
  dealMovesFromStores,
  hydrateRulesStateFromStores,
  tryApplyAction,
  tryDrawRevealed,
} from '~/utils/rulesBridge'
import type { CardName } from '~/utils/cards'

export const useRulesStore = defineStore('rules', () => {
  const state = ref<GameState | null>(null)
  const lastMoves = ref<GameMove[]>([])
  const moveHistory = ref<GameMove[]>([])
  /** Draw was applied in the engine while the table still shows a reveal. */
  const drawHeld = ref(false)

  function record(moves: GameMove[]) {
    lastMoves.value = moves
    moveHistory.value = [...moveHistory.value, ...moves]
  }

  function reset() {
    state.value = null
    lastMoves.value = []
    moveHistory.value = []
    drawHeld.value = false
  }

  function syncFromStores() {
    state.value = hydrateRulesStateFromStores()
    drawHeld.value = false
    return state.value
  }

  function captureDeal() {
    const moves = dealMovesFromStores()
    record(moves)
    syncFromStores()
    return moves
  }

  function ensureState(): GameState {
    if (drawHeld.value && state.value) return state.value
    return syncFromStores()
  }

  function apply(action: GameAction): GameMove[] | null {
    const current = ensureState()
    const result = tryApplyAction(current, action)
    if (!result) {
      syncFromStores()
      return null
    }
    state.value = result.state
    record(result.moves)
    if (action.type === 'draw') drawHeld.value = true
    if (action.type !== 'draw') drawHeld.value = false
    return result.moves
  }

  function applyDraw(revealed?: CardName | null): GameMove[] | null {
    const current = ensureState()
    const result = revealed ? tryDrawRevealed(current, revealed) : tryApplyAction(current, { type: 'draw' })
    if (!result) {
      syncFromStores()
      return null
    }
    state.value = result.state
    record(result.moves)
    drawHeld.value = true
    return result.moves
  }

  function releaseDraw() {
    drawHeld.value = false
  }

  return {
    state,
    lastMoves,
    moveHistory,
    drawHeld,
    reset,
    syncFromStores,
    captureDeal,
    ensureState,
    apply,
    applyDraw,
    releaseDraw,
  }
})
