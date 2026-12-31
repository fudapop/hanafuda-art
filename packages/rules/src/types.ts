import type { CardName } from './cards'
import type { CompletedYaku, ViewingsOption, YakuName } from './yaku'

export type PlayerKey = 'p1' | 'p2'

export type GameOptions = {
  rounds: 3 | 6 | 12
  viewings: ViewingsOption
  double: boolean
  wild: boolean
}

export type Zone =
  | 'deck'
  | 'field'
  | 'hand.p1'
  | 'hand.p2'
  | 'collection.p1'
  | 'collection.p2'
  | 'staged'

export type GamePhase =
  | 'select'
  | 'match-hand'
  | 'draw'
  | 'match-draw'
  | 'decision'
  | 'round-over'
  | 'game-over'

export type RoundResult = {
  round: number
  winner: PlayerKey | null
  score: number
  completedYaku?: CompletedYaku[]
  reason?: string
}

export type GameMove = {
  type: string
  player?: PlayerKey
  cards?: CardName[]
  from?: Zone | Zone[]
  to?: Zone
  yaku?: YakuName[]
  score?: number
  choice?: 'stop' | 'koi-koi'
  winner?: PlayerKey | null
  reason?: string
}

export type GameAction =
  | { type: 'play'; card: CardName; match?: CardName }
  | { type: 'draw' }
  | { type: 'match'; card: CardName }
  | { type: 'decide'; choice: 'stop' | 'koi-koi' }
  | { type: 'next-round' }

export type GameState = {
  seed: number
  rngState: number
  options: GameOptions
  round: number
  turn: number
  phase: GamePhase
  dealer: PlayerKey
  activePlayer: PlayerKey
  hands: Record<PlayerKey, CardName[]>
  field: CardName[]
  deck: CardName[]
  collections: Record<PlayerKey, CardName[]>
  staged: CardName[]
  selected: CardName | null
  selectedFrom: 'hand' | 'deck' | null
  bonusMultiplier: number
  koikoiCalled: boolean
  stopped: boolean
  lastCompleted: Record<PlayerKey, string[]>
  pendingResult: RoundResult | null
  roundHistory: RoundResult[]
  scores: Record<PlayerKey, number>
  roundOver: boolean
  gameOver: boolean
}

export const DEFAULT_OPTIONS: GameOptions = {
  rounds: 3,
  viewings: 'allow',
  double: false,
  wild: false,
}
