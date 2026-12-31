/**
 * Apply one koi-koi action and return the next state plus animation moves.
 *
 * Calling koi-koi and then running out of cards is a draw. That rule is
 * intentional and is preserved here.
 */

import { matchByMonth, type CardName } from './cards'
import { cloneState, dealRound } from './deal'
import { rngFromState } from './rng'
import { scoreMatch, scoreRound } from './scoring'
import type { GameAction, GameMove, GameState, PlayerKey, Zone } from './types'
import {
  applyViewingsOption,
  checkAll,
  getCompleted,
  tagCompletedYaku,
  updateTsukiFuda,
  YAKU,
} from './yaku'

function otherPlayer(player: PlayerKey): PlayerKey {
  return player === 'p1' ? 'p2' : 'p1'
}

function removeCard(zone: CardName[], card: CardName) {
  const index = zone.indexOf(card)
  if (index >= 0) zone.splice(index, 1)
}

function applyWild(wild: boolean) {
  const plains = YAKU.kasu.cards
  const included = plains.includes('kiku-ni-sakazuki')
  if (wild && !included) plains.push('kiku-ni-sakazuki')
  if (!wild && included) plains.splice(plains.indexOf('kiku-ni-sakazuki'), 1)
}

function finishRound(state: GameState, moves: GameMove[], result: GameState['pendingResult']) {
  const saved = result ?? {
    round: state.round,
    winner: null,
    score: 0,
    reason: 'exhausted',
  }
  state.pendingResult = saved
  state.roundHistory[state.round - 1] = saved
  state.scores = scoreMatch(state.roundHistory, state.options.rounds)
  state.roundOver = true
  state.gameOver =
    state.round >= state.options.rounds || state.scores.p1 === 0 || state.scores.p2 === 0
  state.phase = state.gameOver ? 'game-over' : 'round-over'
  moves.push({
    type: 'round-end',
    winner: saved.winner,
    score: saved.score,
    reason: saved.reason,
  })
}

function maybeExhaust(state: GameState, moves: GameMove[]): boolean {
  if (state.hands.p1.length || state.hands.p2.length) return false
  // STOP keeps a yaku saved for this round. Koi-koi with no cards left is a draw.
  if (state.stopped && state.pendingResult) {
    finishRound(state, moves, { ...state.pendingResult, reason: 'stop' })
  } else {
    finishRound(state, moves, {
      round: state.round,
      winner: null,
      score: 0,
      reason: 'exhausted',
    })
  }
  return true
}

function collectAndScore(state: GameState, moves: GameMove[]): boolean {
  applyWild(state.options.wild)
  updateTsukiFuda(state.options.rounds === 12 ? state.round : 0)
  const collection = new Set(state.collections[state.activePlayer])
  const { score, completed } = checkAll(collection, state.options.viewings === 'none')
  const newCompleted = applyViewingsOption(completed, state.options.viewings)
  const tagged = tagCompletedYaku(newCompleted, collection)
  const previous = new Set(state.lastCompleted[state.activePlayer])
  if (tagged.every((yaku) => previous.has(yaku))) return false
  if (!newCompleted.length) return false

  state.lastCompleted[state.activePlayer] = tagged
  const finalScore = scoreRound({
    baseScore: score,
    bonusMultiplier: state.bonusMultiplier,
    doubleOverSeven: state.options.double,
  })
  state.pendingResult = {
    round: state.round,
    winner: state.activePlayer,
    score: finalScore,
    completedYaku: getCompleted(collection, newCompleted),
  }
  moves.push({
    type: 'yaku-completed',
    player: state.activePlayer,
    yaku: newCompleted,
    score: finalScore,
    cards: [...collection],
  })
  state.phase = 'decision'
  return true
}

function playSelected(
  state: GameState,
  card: CardName,
  from: Zone,
  chosenMatch: CardName | undefined,
  moves: GameMove[],
  alreadyPlayed = false,
): 'matched' | 'need-match' | 'discarded' {
  const matches = matchByMonth(state.field, card)

  if (!alreadyPlayed && from.startsWith('hand.')) {
    removeCard(state.hands[state.activePlayer], card)
    moves.push({
      type: 'play-from-hand',
      player: state.activePlayer,
      cards: [card],
      from,
      to: matches.length ? 'staged' : 'field',
    })
  }

  if (matches.length === 0) {
    state.field.push(card)
    if (from === 'deck') {
      moves.push({
        type: 'discard',
        player: state.activePlayer,
        cards: [card],
        from: 'deck',
        to: 'field',
      })
    }
    return 'discarded'
  }

  if (matches.length === 2 && !chosenMatch) {
    state.selected = card
    state.selectedFrom = from === 'deck' ? 'deck' : 'hand'
    state.phase = from === 'deck' ? 'match-draw' : 'match-hand'
    return 'need-match'
  }

  let captured: CardName[]
  if (matches.length === 3) captured = [card, ...matches]
  else if (matches.length === 1) captured = [card, matches[0]!]
  else {
    if (!chosenMatch || !matches.includes(chosenMatch)) {
      throw new Error(`Match ${chosenMatch} is not a legal field card for ${card}`)
    }
    captured = [card, chosenMatch]
  }

  for (const fieldCard of captured.slice(1)) removeCard(state.field, fieldCard)
  moves.push({
    type: 'match',
    player: state.activePlayer,
    cards: captured,
    from: from === 'deck' ? 'deck' : from,
    to: 'staged',
  })
  state.collections[state.activePlayer].push(...captured)
  moves.push({
    type: 'capture-to-collection',
    player: state.activePlayer,
    cards: captured,
    from: 'staged',
    to: `collection.${state.activePlayer}`,
  })
  return 'matched'
}

function afterDrawResolved(state: GameState, moves: GameMove[]) {
  const completed = collectAndScore(state, moves)
  if (completed) return
  advanceTurn(state, moves)
}

function advanceTurn(state: GameState, moves: GameMove[]) {
  state.activePlayer = otherPlayer(state.activePlayer)
  if (state.activePlayer === state.dealer) state.turn += 1
  state.phase = 'select'
  state.selected = null
  state.selectedFrom = null
  maybeExhaust(state, moves)
}

/**
 * Apply one action to a serializable game state.
 *
 * @param state - Current game state
 * @param action - Play, draw, match, decide, or next-round
 * @returns Next state and the moves produced by the action
 * @throws If the action is illegal in the current phase
 */
export function applyAction(
  state: GameState,
  action: GameAction,
): { state: GameState; moves: GameMove[] } {
  const next = cloneState(state)
  const moves: GameMove[] = []

  if (action.type === 'next-round') {
    if (!next.roundOver || next.gameOver) {
      throw new Error('next-round is only legal after a finished round')
    }
    const winner = next.roundHistory[next.round - 1]?.winner ?? null
    next.dealer = winner ?? 'p1'
    next.round += 1
    next.roundOver = false
    return dealRound(next)
  }

  if (next.roundOver || next.gameOver) {
    throw new Error(`Cannot ${action.type} after the round has ended`)
  }

  if (action.type === 'play') {
    if (next.phase !== 'select') throw new Error(`play is illegal in phase ${next.phase}`)
    if (!next.hands[next.activePlayer].includes(action.card)) {
      throw new Error(`${action.card} is not in ${next.activePlayer}'s hand`)
    }
    const from: Zone = `hand.${next.activePlayer}`
    const outcome = playSelected(next, action.card, from, action.match, moves)
    if (outcome === 'need-match') return { state: next, moves }
    next.phase = 'draw'
    return { state: next, moves }
  }

  if (action.type === 'match') {
    if (next.phase !== 'match-hand' && next.phase !== 'match-draw') {
      throw new Error(`match is illegal in phase ${next.phase}`)
    }
    if (!next.selected) throw new Error('No card is waiting for a match')
    const from: Zone =
      next.selectedFrom === 'deck' ? 'deck' : `hand.${next.activePlayer}`
    playSelected(next, next.selected, from, action.card, moves, true)
    if (next.selectedFrom === 'hand') {
      next.phase = 'draw'
      next.selected = null
      next.selectedFrom = null
      return { state: next, moves }
    }
    next.selected = null
    next.selectedFrom = null
    afterDrawResolved(next, moves)
    return { state: next, moves }
  }

  if (action.type === 'draw') {
    if (next.phase !== 'draw') throw new Error(`draw is illegal in phase ${next.phase}`)
    if (next.deck.length === 0) {
      finishRound(next, moves, {
        round: next.round,
        winner: null,
        score: 0,
        reason: 'exhausted',
      })
      return { state: next, moves }
    }
    const drawn = next.deck.shift()!
    moves.push({
      type: 'draw-from-deck',
      player: next.activePlayer,
      cards: [drawn],
      from: 'deck',
      to: 'staged',
    })
    const outcome = playSelected(next, drawn, 'deck', undefined, moves)
    if (outcome === 'need-match') return { state: next, moves }
    afterDrawResolved(next, moves)
    return { state: next, moves }
  }

  if (action.type === 'decide') {
    if (next.phase !== 'decision') throw new Error(`decide is illegal in phase ${next.phase}`)
    const canContinue = next.hands[next.activePlayer].length > 0
    if (canContinue) {
      // Keep the seeded RNG aligned with the fixture recorder, which rolls
      // for the CPU koi-koi chance whenever the player can still continue.
      const rng = rngFromState(next.rngState)
      rng.next()
      next.rngState = rng.state
    }
    moves.push({
      type: 'koi-koi-decision',
      player: next.activePlayer,
      choice: action.choice,
    })
    if (action.choice === 'stop') {
      next.stopped = true
      finishRound(next, moves, next.pendingResult ? { ...next.pendingResult, reason: 'stop' } : null)
      return { state: next, moves }
    }
    if (!canContinue) throw new Error('Cannot call koi-koi with an empty hand')
    next.koikoiCalled = true
    next.bonusMultiplier += 1
    advanceTurn(next, moves)
    return { state: next, moves }
  }

  throw new Error(`Unknown action ${(action as GameAction).type}`)
}
