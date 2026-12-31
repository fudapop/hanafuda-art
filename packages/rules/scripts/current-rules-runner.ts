/**
 * Headless CPU vs CPU runner that plays the CURRENT hanafuda-art rules.
 *
 * Uses snapshots of the live frontend utils (cards.ts, yaku.ts) so fixtures
 * capture current dealing, including calendar deck order, Fisher-Yates, and
 * the CollectionArea scoring path. The committed fixtures remain the parity
 * source of truth after the frontend switch.
 */

import {
  CARDS,
  DECK,
  matchByMonth,
  shuffle,
  type CardName,
} from './current-cards.ts'
import {
  checkAll,
  checkForWin,
  getCompleted,
  getProgress,
  updateTsukiFuda,
  viewingYaku,
  YAKU,
  type CompletedYaku,
  type YakuName,
  type YakuProgress,
} from './current-yaku.ts'

export type PlayerKey = 'p1' | 'p2'

export type ViewingsOption = 'allow' | 'limited' | 'none'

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

export type RecordedMove = {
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

export type RoundResult = {
  round: number
  winner: PlayerKey | null
  score: number
  completedYaku?: CompletedYaku[]
  reason?: string
}

export type RecordedAction =
  | { type: 'play'; card: CardName; match?: CardName }
  | { type: 'draw' }
  | { type: 'match'; card: CardName }
  | { type: 'decide'; choice: 'stop' | 'koi-koi' }
  | { type: 'next-round' }

export type Fixture = {
  id: string
  covers: string[]
  seed: number
  options: GameOptions
  deal: {
    hands: Record<PlayerKey, CardName[]>
    field: CardName[]
    deck: CardName[]
    dealer: PlayerKey
  }
  actions: RecordedAction[]
  moves: RecordedMove[]
  rounds: RoundResult[]
  scores: Record<PlayerKey, number>
}

type CpuState = {
  hands: Record<PlayerKey, CardName[]>
  field: CardName[]
  deck: CardName[]
  collections: Record<PlayerKey, CardName[]>
}

const DEFAULT_OPTIONS: GameOptions = {
  rounds: 3,
  viewings: 'allow',
  double: false,
  wild: false,
}

/** Mulberry32. Same generator the rules package uses for seeded deals. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function withSeededRandom<T>(seed: number, fn: () => T): T {
  const rng = mulberry32(seed)
  const original = Math.random
  Math.random = rng
  try {
    return fn()
  } finally {
    Math.random = original
  }
}

function cloneCards(cards: CardName[]): CardName[] {
  return [...cards]
}

function removeCard(zone: CardName[], card: CardName) {
  const index = zone.indexOf(card)
  if (index >= 0) zone.splice(index, 1)
}

function otherPlayer(player: PlayerKey): PlayerKey {
  return player === 'p1' ? 'p2' : 'p1'
}

function applyWild(wild: boolean) {
  const plains = YAKU.kasu.cards
  const included = plains.includes('kiku-ni-sakazuki')
  if (wild && !included) plains.push('kiku-ni-sakazuki')
  if (!wild && included) plains.splice(plains.indexOf('kiku-ni-sakazuki'), 1)
}

function applyViewings(yakuList: YakuName[], viewings: ViewingsOption): YakuName[] {
  const filtered = yakuList.filter((yaku) => !viewingYaku.has(yaku))
  if (viewings === 'none') return filtered
  if (viewings === 'limited') return filtered.length ? yakuList : filtered
  return yakuList
}

function applyDouble(baseScore: number, enabled: boolean): number {
  if (!enabled || baseScore < 7) return baseScore
  return baseScore * 2
}

function tagYaku(yakuList: YakuName[], collection: Set<CardName>): string[] {
  return yakuList.map((yaku) => {
    if (yaku === 'kasu' || yaku === 'tan-zaku' || yaku === 'tane-zaku') {
      const extra = YAKU[yaku].find(collection).length - YAKU[yaku].numRequired
      return `${yaku}+${extra}`
    }
    return yaku
  })
}

function rateProgress(progress: YakuProgress[], restCards: CardName[], viewings: ViewingsOption) {
  const filteredList = progress.filter((p) => !viewingYaku.has(p.yaku.name))
  switch (viewings) {
    case 'none':
      progress = filteredList
    // fall through
    case 'limited':
      if (!filteredList.length) progress = filteredList
      break
    case 'allow':
      break
  }

  let score = 0
  for (const { yaku, collectedCards, gotPoints } of progress) {
    if (gotPoints) {
      score += gotPoints
    } else {
      const got = collectedCards.length / yaku.numRequired
      const couldGet = yaku.find(new Set([...collectedCards, ...restCards])).length / yaku.numRequired
      score += got * couldGet * yaku.points
    }
  }
  return score
}

function rateDiscard(card: CardName, restCards: CardName[]): number {
  const theCard = CARDS[card]
  let discardPenality = 0
  switch (theCard?.type) {
    case 'bright':
      discardPenality = -20
      break
    case 'animal':
      discardPenality = -10
      break
    case 'ribbon':
      discardPenality = -5
      break
    case 'plain':
      discardPenality = -1
      break
  }
  return discardPenality + matchByMonth(restCards, card).length / 3
}

function chooseHandCard(state: CpuState, player: PlayerKey, viewings: ViewingsOption): CardName {
  const cardsInHand = [...state.hands[player]]
  const handScores = Array(cardsInHand.length).fill(0)
  const collection = [...state.collections[player]]
  const opponentCollection = new Set(state.collections[otherPlayer(player)])

  cardsInHand.forEach((card, i) => {
    const restCards = cardsInHand.toSpliced(i, 1)
    const matches = matchByMonth(state.field, card)
    switch (matches.length) {
      case 0:
        handScores[i] = rateDiscard(card, restCards)
        return
      case 1:
      case 3: {
        const p = getProgress(new Set([card, ...matches, ...collection]), opponentCollection)
        handScores[i] = rateProgress(p, restCards, viewings)
        return
      }
      case 2: {
        const p0 = getProgress(
          new Set([card, matches[0], ...collection].filter((c) => !!c)),
          opponentCollection,
        )
        const p1 = getProgress(
          new Set([card, matches[1], ...collection].filter((c) => !!c)),
          opponentCollection,
        )
        handScores[i] = Math.max(
          rateProgress(p0, restCards, viewings),
          rateProgress(p1, restCards, viewings),
        )
        return
      }
    }
  })

  const maxScoreIndex = handScores.reduce(
    (iMax, x, i, arr) => (!Number.isNaN(Number(arr[iMax])) && x > Number(arr[iMax]) ? i : iMax),
    0,
  )
  return cardsInHand[maxScoreIndex]!
}

function chooseMatch(
  state: CpuState,
  player: PlayerKey,
  selected: CardName,
  matches: CardName[],
  viewings: ViewingsOption,
): CardName {
  if (matches.length !== 2) return matches[0]!
  const cardsInHand = [...state.hands[player]]
  const collection = [...state.collections[player]]
  const opponentCollection = new Set(state.collections[otherPlayer(player)])
  const p0 = getProgress(
    new Set([selected, matches[0], ...collection].filter((c) => !!c)),
    opponentCollection,
  )
  const p1 = getProgress(
    new Set([selected, matches[1], ...collection].filter((c) => !!c)),
    opponentCollection,
  )
  const best =
    rateProgress(p0, cardsInHand, viewings) > rateProgress(p1, cardsInHand, viewings) ? 0 : 1
  return matches[best]!
}

function koikoiChance(state: CpuState, player: PlayerKey, alreadyCalled: boolean): number {
  let percentChance = 25
  percentChance += 5 * state.collections[player].length
  percentChance += -5 * state.collections[otherPlayer(player)].length
  percentChance += alreadyCalled ? -25 : 0
  percentChance += state.hands[player].length < 2 ? -75 : 5 * state.hands[player].length
  return percentChance
}

function scoreboard(history: RoundResult[], maxRounds: number): Record<PlayerKey, number> {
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

function dealFromDeck(deck: CardName[]) {
  const cards = deck.slice(0, 24)
  return {
    hands: {
      p1: cards.slice(0, 8),
      p2: cards.slice(8, 16),
    } as Record<PlayerKey, CardName[]>,
    field: cards.slice(16),
    deck: deck.slice(24),
  }
}

/**
 * Play one full seeded game with the current hanafuda-art rules.
 *
 * @param seed - RNG seed used for shuffle and CPU koi-koi rolls
 * @param options - Rule options matching the config store
 * @returns Recorded fixture body without id/covers
 */
export function playCurrentRulesGame(
  seed: number,
  options: Partial<GameOptions> = {},
): Omit<Fixture, 'id' | 'covers'> {
  return withSeededRandom(seed, () => playGame(seed, { ...DEFAULT_OPTIONS, ...options }))
}

function playGame(seed: number, options: GameOptions): Omit<Fixture, 'id' | 'covers'> {
  applyWild(options.wild)
  updateTsukiFuda(options.rounds === 12 ? 1 : 0)

  const actions: RecordedAction[] = []
  const moves: RecordedMove[] = []
  const rounds: RoundResult[] = []

  let dealer: PlayerKey = 'p1'
  let firstDeal: Fixture['deal'] | null = null

  const startDeal = () => dealFromDeck(shuffle([...DECK] as CardName[]))

  try {
    for (let round = 1; round <= options.rounds; round++) {
      updateTsukiFuda(options.rounds === 12 ? round : 0)

      let dealt = startDeal()
      let fieldWin = checkForWin(new Set(dealt.field))
      let redeals = 0
      while (fieldWin && redeals < 20) {
        moves.push({
          type: 'redeal',
          reason: `field-${fieldWin.name}`,
          cards: cloneCards(dealt.field),
        })
        dealt = startDeal()
        fieldWin = checkForWin(new Set(dealt.field))
        redeals++
      }

      const state: CpuState = {
        hands: { p1: cloneCards(dealt.hands.p1), p2: cloneCards(dealt.hands.p2) },
        field: cloneCards(dealt.field),
        deck: cloneCards(dealt.deck),
        collections: { p1: [], p2: [] },
      }

      if (!firstDeal) {
        firstDeal = {
          hands: { p1: cloneCards(state.hands.p1), p2: cloneCards(state.hands.p2) },
          field: cloneCards(state.field),
          deck: cloneCards(state.deck),
          dealer,
        }
      }

      moves.push({
        type: 'deal',
        cards: [...state.hands.p1, ...state.hands.p2, ...state.field, ...state.deck],
      })

      const teyakuOrder: PlayerKey[] = [dealer, otherPlayer(dealer)]
      let instant: { player: PlayerKey; yaku: CompletedYaku } | null = null
      for (const who of teyakuOrder) {
        const completed = checkForWin(new Set(state.hands[who]))
        if (completed) {
          instant = { player: who, yaku: completed }
          break
        }
      }

      if (instant) {
        const cards = cloneCards(instant.yaku.cards)
        for (const card of cards) removeCard(state.hands[instant.player], card)
        state.collections[instant.player].push(...cards)
        moves.push({
          type: 'capture-to-collection',
          player: instant.player,
          cards,
          from: `hand.${instant.player}`,
          to: `collection.${instant.player}`,
        })
        const result: RoundResult = {
          round,
          winner: instant.player,
          score: instant.yaku.points,
          completedYaku: [instant.yaku],
          reason: instant.yaku.name,
        }
        rounds.push(result)
        moves.push({
          type: 'yaku-completed',
          player: instant.player,
          yaku: [instant.yaku.name],
          score: instant.yaku.points,
          cards,
        })
        moves.push({
          type: 'round-end',
          winner: instant.player,
          score: instant.yaku.points,
          reason: instant.yaku.name,
        })
        dealer = instant.player
        const board = scoreboard(rounds, options.rounds)
        if (round >= options.rounds || board.p1 === 0 || board.p2 === 0) break
        actions.push({ type: 'next-round' })
        continue
      }

      let active: PlayerKey = dealer
      let bonusMultiplier = 1
      let koikoiCalled = false
      let pending: RoundResult | null = null
      let stopped = false
      const lastCompleted: Record<PlayerKey, Set<string>> = {
        p1: new Set(),
        p2: new Set(),
      }

      const collectAndScore = () => {
        const collection = new Set(state.collections[active])
        const { score, completed } = checkAll(collection, options.viewings === 'none')
        const newCompleted = applyViewings(completed, options.viewings)
        const tagged = tagYaku(newCompleted, collection)
        if (tagged.every((yaku) => lastCompleted[active].has(yaku))) return
        if (!newCompleted.length) return

        lastCompleted[active] = new Set(tagged)
        const doubled = applyDouble(score, options.double)
        const finalScore = doubled * bonusMultiplier
        pending = {
          round,
          winner: active,
          score: finalScore,
          completedYaku: getCompleted(collection, newCompleted),
        }
        moves.push({
          type: 'yaku-completed',
          player: active,
          yaku: newCompleted,
          score: finalScore,
          cards: [...collection],
        })
      }

      const playCard = (card: CardName, from: Zone, chosenMatch?: CardName) => {
        const matches = matchByMonth(state.field, card)
        if (from.startsWith('hand.')) {
          removeCard(state.hands[active], card)
          moves.push({
            type: 'play-from-hand',
            player: active,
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
              player: active,
              cards: [card],
              from: 'deck',
              to: 'field',
            })
          }
          return
        }

        let captured: CardName[]
        if (matches.length === 3) captured = [card, ...matches]
        else if (matches.length === 1) captured = [card, matches[0]!]
        else {
          const match = chosenMatch ?? chooseMatch(state, active, card, matches, options.viewings)
          captured = [card, match]
        }

        for (const fieldCard of captured.slice(1)) removeCard(state.field, fieldCard)
        moves.push({
          type: 'match',
          player: active,
          cards: captured,
          from: from === 'deck' ? 'deck' : from,
          to: 'staged',
        })
        state.collections[active].push(...captured)
        moves.push({
          type: 'capture-to-collection',
          player: active,
          cards: captured,
          from: 'staged',
          to: `collection.${active}`,
        })
      }

      const endRound = (result: RoundResult) => {
        rounds.push(result)
        moves.push({
          type: 'round-end',
          winner: result.winner,
          score: result.score,
          reason: result.reason,
        })
      }

      let safety = 0
      let roundEnded = false
      while (!roundEnded && safety < 80) {
        safety++
        if (state.hands.p1.length === 0 && state.hands.p2.length === 0) {
          // STOP keeps a yaku saved for this round. Koi-koi with no cards left is a draw.
          if (stopped && pending) endRound({ ...pending, reason: 'stop' })
          else endRound({ round, winner: null, score: 0, reason: 'exhausted' })
          roundEnded = true
          break
        }

        const handCard = chooseHandCard(state, active, options.viewings)
        const handMatches = matchByMonth(state.field, handCard)
        const handMatch =
          handMatches.length === 2
            ? chooseMatch(state, active, handCard, handMatches, options.viewings)
            : undefined
        actions.push({ type: 'play', card: handCard, match: handMatch })
        playCard(handCard, `hand.${active}`, handMatch)

        if (state.deck.length === 0) {
          endRound({ round, winner: null, score: 0, reason: 'exhausted' })
          roundEnded = true
          break
        }

        const drawn = state.deck.shift()!
        actions.push({ type: 'draw' })
        moves.push({
          type: 'draw-from-deck',
          player: active,
          cards: [drawn],
          from: 'deck',
          to: 'staged',
        })
        const drawMatches = matchByMonth(state.field, drawn)
        const drawMatch =
          drawMatches.length === 2
            ? chooseMatch(state, active, drawn, drawMatches, options.viewings)
            : undefined
        if (drawMatch) actions.push({ type: 'match', card: drawMatch })
        playCard(drawn, 'deck', drawMatch)

        pending = pending && pending.winner !== active ? pending : pending
        const pendingBefore = pending
        collectAndScore()
        const justCompleted = pending !== pendingBefore && pending?.winner === active

        if (justCompleted && pending) {
          const canContinue = state.hands[active].length > 0
          const chance = koikoiChance(state, active, koikoiCalled)
          const callKoikoi = canContinue && Math.floor(Math.random() * 100) < chance
          const choice = callKoikoi ? 'koi-koi' : 'stop'
          actions.push({ type: 'decide', choice })
          moves.push({
            type: 'koi-koi-decision',
            player: active,
            choice,
          })
          if (choice === 'stop') {
            stopped = true
            endRound({ ...pending, reason: 'stop' })
            roundEnded = true
            break
          }
          koikoiCalled = true
          bonusMultiplier++
        }

        active = otherPlayer(active)
      }

      if (!roundEnded) {
        endRound({ round, winner: null, score: 0, reason: 'exhausted' })
      }

      const last = rounds[rounds.length - 1]!
      dealer = last.winner ?? 'p1'
      const board = scoreboard(rounds, options.rounds)
      if (round >= options.rounds || board.p1 === 0 || board.p2 === 0) break
      if (round < options.rounds) actions.push({ type: 'next-round' })
    }
  } finally {
    applyWild(false)
    updateTsukiFuda(0)
  }

  return {
    seed,
    options,
    deal: firstDeal!,
    actions,
    moves,
    rounds,
    scores: scoreboard(rounds, options.rounds),
  }
}
