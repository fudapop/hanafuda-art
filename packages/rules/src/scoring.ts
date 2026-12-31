/**
 * Round and match scoring for hanafuda-art koi-koi.
 */

import type { PlayerKey } from './types'

export type RoundScoreInput = {
  baseScore: number
  bonusMultiplier: number
  doubleOverSeven: boolean
}

/**
 * Double a base yaku score when the option is on and the base is 7 or more.
 *
 * @param baseScore - Yaku points before the koi-koi multiplier
 * @param enabled - Whether double-over-seven is on
 * @returns Base score, doubled when the option applies
 */
export function applyDoubleScoreOption(baseScore: number, enabled: boolean): number {
  if (!enabled || baseScore < 7) return baseScore
  return baseScore * 2
}

/**
 * Apply double-over-seven, then the koi-koi multiplier.
 *
 * @param input - Base score, current multiplier, and the double option
 * @returns Points awarded for the round
 */
export function scoreRound(input: RoundScoreInput): number {
  return applyDoubleScoreOption(input.baseScore, input.doubleOverSeven) * input.bonusMultiplier
}

export type RoundResultLike = {
  winner: PlayerKey | null
  score: number
}

/**
 * Match scoreboard used by the current game: each player starts with
 * `10 * rounds`, winners add, losers subtract, and scores clamp to `[0, 2 * base]`.
 *
 * @param history - Completed round results
 * @param maxRounds - Match length
 * @returns Scores for p1 and p2
 */
export function scoreMatch(
  history: RoundResultLike[],
  maxRounds: number,
): Record<PlayerKey, number> {
  const baseScore = 10 * maxRounds
  const maxScore = baseScore * 2
  const calc = (player: PlayerKey) =>
    history
      .filter((result) => result.winner === player)
      .reduce((total, result) => total + result.score, 0)
  const limit = (score: number) => {
    if (score < 0) return 0
    if (score > maxScore) return maxScore
    return score
  }
  return {
    p1: limit(baseScore + calc('p1') - calc('p2')),
    p2: limit(baseScore + calc('p2') - calc('p1')),
  }
}
