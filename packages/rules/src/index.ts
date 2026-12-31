/**
 * @fileoverview Pure koi-koi rules for hanafuda-art.
 *
 * `deal` and `applyAction` return the next serializable state plus a list of
 * moves. Scoring uses the koi-koi multiplier and the existing table options.
 * Card data and matching yaku checks come from `@fudapop/hanafuda-js`; where
 * that library differs, hanafuda-art behavior wins. See the package README.
 *
 * @example
 * ```ts
 * const opening = deal(1, { rounds: 3, viewings: 'allow', double: false, wild: false })
 * const next = applyAction(opening.state, { type: 'play', card: opening.state.hands.p1[0]! })
 * ```
 */

export {
  CARD_TYPES,
  CARDS,
  DECK,
  getCardsOfMonth,
  getCardsOfType,
  matchByMonth,
  shuffle,
  sortByType,
  toCardIndices,
  type CardName,
  type CardsByType,
  type CardType,
  type FlowerCard,
} from './cards'
export { applyAction } from './applyAction'
export { deal, dealRound } from './deal'
export { createRng, rngFromState, shuffleWith } from './rng'
export {
  applyDoubleScoreOption,
  scoreMatch,
  scoreRound,
} from './scoring'
export {
  DEFAULT_OPTIONS,
  type GameAction,
  type GameMove,
  type GameOptions,
  type GamePhase,
  type GameState,
  type PlayerKey,
  type RoundResult,
  type Zone,
} from './types'
export {
  applyViewingsOption,
  checkAll,
  checkForTeyaku,
  checkForWin,
  getCompleted,
  getProgress,
  tagCompletedYaku,
  teyaku,
  updateTsukiFuda,
  viewingYaku,
  YAKU,
  YAKU_NAMES,
  type CheckAllOptions,
  type CompletedYaku,
  type ViewingsOption,
  type Yaku,
  type YakuName,
  type YakuProgress,
} from './yaku'
