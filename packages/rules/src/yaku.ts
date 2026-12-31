/**
 * Yaku checks for hanafuda-art.
 *
 * Card data, bright/ribbon/animal/chaff/month checks, and teyaku come from
 * `@fudapop/hanafuda-js`. Viewing rules, limited/none options, sake-cup wild,
 * tsuki-fuda month cards, and the mutable `YAKU` table stay on hanafuda-art
 * behavior. See the package README for every override.
 */

import { createCollection } from '@fudapop/hanafuda-js/core'
import {
  checkTeyaku as libCheckTeyaku,
  createScoringManager,
} from '@fudapop/hanafuda-js/scoring'
import {
  CARDS,
  DECK,
  getCardsOfMonth,
  toCardIndices,
  type CardName,
} from './cards'

type RuleConfig = NonNullable<Parameters<typeof createScoringManager>[0]>

export const YAKU_NAMES = [
  'gokou',
  'shikou',
  'ame-shikou',
  'sankou',
  'hanami-zake',
  'tsukimi-zake',
  'ino-shika-chou',
  'aka-tan',
  'ao-tan',
  'tan-zaku',
  'tane-zaku',
  'kasu',
  'kuttsuki',
  'teshi',
  'tsuki-fuda',
] as const

export type YakuName = (typeof YAKU_NAMES)[number]

export type Yaku = {
  name: YakuName
  description: string[]
  points: number
  cards: CardName[]
  numRequired: number
  find: (collection: Set<CardName>) => CardName[]
  check: (collection: Set<CardName>, month?: number) => number
}

export type CompletedYaku = {
  name: YakuName
  cards: CardName[]
  points: number
}

export type YakuProgress = {
  yaku: Yaku
  collectedCards: CardName[]
  gotPoints: number
}

export type ViewingsOption = 'allow' | 'limited' | 'none'

function getIntersection(collectedCards: Set<CardName>, yakuCards: CardName[]) {
  return yakuCards.filter((card) => collectedCards.has(card))
}

function getExtraPoints(numRequired: number, numCollected: number): number {
  return numCollected - numRequired
}

function collectionOf(cards: Iterable<CardName>) {
  return createCollection({ cards: toCardIndices(cards) })
}

const HANAFUDA_ART_RULES: RuleConfig = {
  bright: { allowMultiple: false },
  animal: { countSakeCup: true, allowMultiple: true },
  ribbon: { allowMultiple: true },
  viewing: {
    points: 5,
    hanamiPoints: 5,
    tsukimiPoints: 5,
    seasonalOnly: false,
    seasonalBonus: false,
    weatherDependent: false,
  },
  chaff: { extraPoints: 1, countSakeCup: false },
  month: { allowMultipleMonths: false },
}

function scoringRules(sakeWild: boolean): RuleConfig {
  return {
    ...HANAFUDA_ART_RULES,
    chaff: { extraPoints: 1, countSakeCup: sakeWild },
  }
}

/**
 * Check a dealt hand or field for teshi / kuttsuki using hanafuda-js, then
 * report the cards the way hanafuda-art does (four of a month, or the whole set).
 *
 * @param cardArr - Eight dealt cards
 * @returns Yaku name and cards, or `[null, []]`
 */
export function checkForTeyaku(cardArr: CardName[]): [YakuName | null, CardName[]] {
  const results = libCheckTeyaku(toCardIndices(cardArr))
  const found = results[0]
  if (!found) return [null, []]
  if (found.name === 'kuttsuki') return ['kuttsuki', cardArr]
  if (found.name === 'teshi') {
    const suitCount = new Map<number, number>()
    for (const card of cardArr) {
      const month = CARDS[card]?.month
      if (!month) continue
      suitCount.set(month, (suitCount.get(month) ?? 0) + 1)
    }
    return ['teshi', cardArr.filter((card) => suitCount.get(CARDS[card]?.month ?? 0) === 4)]
  }
  return [null, []]
}

const YAKU: Record<YakuName, Yaku> = {
  gokou: {
    name: 'gokou',
    points: 15,
    description: ['Five Brights'],
    cards: [
      'matsu-ni-tsuru',
      'sakura-ni-maku',
      'susuki-ni-tsuki',
      'kiri-ni-ho-oh',
      'yanagi-ni-ono-no-toufuu',
    ],
    numRequired: 5,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      return this.find(collection).length < this.numRequired ? 0 : this.points
    },
  },
  shikou: {
    name: 'shikou',
    points: 8,
    description: ['Four Brights'],
    cards: ['matsu-ni-tsuru', 'sakura-ni-maku', 'susuki-ni-tsuki', 'kiri-ni-ho-oh'],
    numRequired: 4,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      if (collection.has('yanagi-ni-ono-no-toufuu')) return 0
      return this.find(collection).length !== this.numRequired ? 0 : this.points
    },
  },
  'ame-shikou': {
    name: 'ame-shikou',
    points: 7,
    description: ['Rainy Four Brights ( Any 3 + Rain Man )'],
    cards: [
      'matsu-ni-tsuru',
      'sakura-ni-maku',
      'susuki-ni-tsuki',
      'kiri-ni-ho-oh',
      'yanagi-ni-ono-no-toufuu',
    ],
    numRequired: 4,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      if (!collection.has('yanagi-ni-ono-no-toufuu')) return 0
      return this.find(collection).length !== this.numRequired ? 0 : this.points
    },
  },
  sankou: {
    name: 'sankou',
    description: ['Three Brights ( Any 3 except Rain-Man )'],
    points: 6,
    cards: ['matsu-ni-tsuru', 'sakura-ni-maku', 'susuki-ni-tsuki', 'kiri-ni-ho-oh'],
    numRequired: 3,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      if (collection.has('yanagi-ni-ono-no-toufuu')) return 0
      return this.find(collection).length !== this.numRequired ? 0 : this.points
    },
  },
  'ino-shika-chou': {
    name: 'ino-shika-chou',
    points: 5,
    description: ['Boar, Deer & Butterfly'],
    cards: ['hagi-ni-inoshishi', 'momiji-ni-shika', 'botan-ni-chou'],
    numRequired: 3,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      return this.find(collection).length < this.numRequired ? 0 : this.points
    },
  },
  'hanami-zake': {
    name: 'hanami-zake',
    points: 5,
    description: ['Flower Viewing'],
    cards: ['sakura-ni-maku', 'kiku-ni-sakazuki'],
    numRequired: 2,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      return this.find(collection).length < this.numRequired ? 0 : this.points
    },
  },
  'tsukimi-zake': {
    name: 'tsukimi-zake',
    points: 5,
    description: ['Moon Viewing'],
    cards: ['susuki-ni-tsuki', 'kiku-ni-sakazuki'],
    numRequired: 2,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      return this.find(collection).length < this.numRequired ? 0 : this.points
    },
  },
  'aka-tan': {
    name: 'aka-tan',
    points: 5,
    description: ['Red Poetry Ribbons'],
    cards: ['matsu-no-tan', 'ume-no-tan', 'sakura-no-tan'],
    numRequired: 3,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      return this.find(collection).length < this.numRequired ? 0 : this.points
    },
  },
  'ao-tan': {
    name: 'ao-tan',
    points: 5,
    description: ['Blue Ribbons'],
    cards: ['botan-no-tan', 'kiku-no-tan', 'momiji-no-tan'],
    numRequired: 3,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      return this.find(collection).length < this.numRequired ? 0 : this.points
    },
  },
  'tan-zaku': {
    name: 'tan-zaku',
    points: 1,
    description: ['Any 5 Ribbons ( + 1pt / extra )'],
    cards: [
      'matsu-no-tan',
      'ume-no-tan',
      'sakura-no-tan',
      'ayame-no-tan',
      'hagi-no-tan',
      'botan-no-tan',
      'fuji-no-tan',
      'kiku-no-tan',
      'momiji-no-tan',
      'yanagi-no-tan',
    ],
    numRequired: 5,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      const progress = this.find(collection)
      if (progress.length < this.numRequired) return 0
      return this.points + getExtraPoints(this.numRequired, progress.length)
    },
  },
  'tane-zaku': {
    name: 'tane-zaku',
    points: 1,
    description: ['Any 5 Animals ( + 1pt / extra )'],
    cards: [
      'ume-ni-uguisu',
      'ayame-ni-yatsuhashi',
      'hagi-ni-inoshishi',
      'botan-ni-chou',
      'fuji-ni-kakku',
      'susuki-ni-kari',
      'kiku-ni-sakazuki',
      'momiji-ni-shika',
      'yanagi-ni-tsubame',
    ],
    numRequired: 5,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      const progress = this.find(collection)
      if (progress.length < this.numRequired) return 0
      return this.points + getExtraPoints(this.numRequired, progress.length)
    },
  },
  kasu: {
    name: 'kasu',
    points: 1,
    description: ['Any 10 Plains ( + 1pt / extra )'],
    cards: [
      'matsu-no-kasu-1',
      'matsu-no-kasu-2',
      'ume-no-kasu-1',
      'ume-no-kasu-2',
      'sakura-no-kasu-1',
      'sakura-no-kasu-2',
      'ayame-no-kasu-1',
      'ayame-no-kasu-2',
      'hagi-no-kasu-1',
      'hagi-no-kasu-2',
      'botan-no-kasu-1',
      'botan-no-kasu-2',
      'fuji-no-kasu-1',
      'fuji-no-kasu-2',
      'susuki-no-kasu-1',
      'susuki-no-kasu-2',
      'kiku-no-kasu-1',
      'kiku-no-kasu-2',
      'momiji-no-kasu-1',
      'momiji-no-kasu-2',
      'yanagi-no-kasu',
      'kiri-no-kasu-1',
      'kiri-no-kasu-2',
      'kiri-no-kasu-3',
    ],
    numRequired: 10,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      const progress = this.find(collection)
      if (progress.length < this.numRequired) return 0
      return this.points + getExtraPoints(this.numRequired, progress.length)
    },
  },
  kuttsuki: {
    name: 'kuttsuki',
    points: 6,
    description: ['4 pairs in hand'],
    cards: [],
    numRequired: 8,
    find() {
      return []
    },
    check(hand) {
      if (hand.size < this.numRequired) return 0
      const [yaku, cards] = checkForTeyaku([...hand])
      if (yaku === this.name) {
        this.cards = cards
        return this.points
      }
      return 0
    },
  },
  teshi: {
    name: 'teshi',
    points: 6,
    description: ['4 of a kind in hand'],
    cards: [],
    numRequired: 8,
    find() {
      return []
    },
    check(hand) {
      if (hand.size < this.numRequired) return 0
      const [yaku, cards] = checkForTeyaku([...hand])
      if (yaku === this.name) {
        this.cards = cards
        return this.points
      }
      return 0
    },
  },
  'tsuki-fuda': {
    name: 'tsuki-fuda',
    points: 4,
    description: ['Cards of the Month'],
    cards: [],
    numRequired: 4,
    find(collection) {
      return getIntersection(collection, this.cards)
    },
    check(collection) {
      if (collection.size < this.numRequired) return 0
      return this.find(collection).length < this.numRequired ? 0 : this.points
    },
  },
}

export const teyaku = new Set<YakuName>(['kuttsuki', 'teshi'])
export const viewingYaku = new Set<YakuName>(['hanami-zake', 'tsukimi-zake'])

export type CheckAllOptions = {
  excludeViewingYaku?: boolean
  sakeWild?: boolean
  currentMonth?: number
}

/**
 * Score captured cards with hanafuda-art yaku rules.
 *
 * Uses the hanafuda-js scoring manager for bright, animal, ribbon, viewing,
 * and chaff yaku. Tsuki-fuda still follows the mutable month-card list so a
 * 3- or 6-round game (month 0) cannot complete it.
 *
 * @param collection - Captured cards
 * @param excludeViewingYaku - When true, viewing yaku are omitted (`viewings: none`)
 * @returns Completed yaku names and base score
 */
export function checkAll(
  collection: Set<CardName>,
  excludeViewingYaku?: boolean,
): {
  completed: YakuName[]
  score: number
} {
  const sakeWild = YAKU.kasu.cards.includes('kiku-ni-sakazuki')
  const scoring = createScoringManager(scoringRules(sakeWild))
  const results = scoring(collectionOf(collection), {})
  const pointsByName = new Map<YakuName, number>()

  for (const result of results) {
    const name = result.name as YakuName
    if (teyaku.has(name)) continue
    if (excludeViewingYaku && viewingYaku.has(name)) continue
    // hanafuda-js ame-shikou scores rain + any 2 other brights; hanafuda-art
    // requires rain + 3 others. Confirm every lib hit against the current table.
    const confirmed = YAKU[name]?.check(collection) ?? 0
    if (confirmed) pointsByName.set(name, confirmed)
  }

  const tsukiPoints = YAKU['tsuki-fuda'].check(collection)
  if (tsukiPoints) pointsByName.set('tsuki-fuda', tsukiPoints)

  const completed: YakuName[] = []
  let score = 0
  for (const yaku of Object.values(YAKU)) {
    const points = pointsByName.get(yaku.name)
    if (!points) continue
    completed.push(yaku.name)
    score += points
  }

  return { completed, score }
}

/**
 * Progress toward each non-teyaku yaku, dropping yaku the opponent has blocked.
 *
 * @param collection - Cards already captured, plus the candidate capture
 * @param opponentCollection - Opponent's captured cards
 * @returns Progress rows the CPU uses to rate a play
 */
export function getProgress(
  collection: Set<CardName>,
  opponentCollection: Set<CardName>,
): YakuProgress[] {
  return [...Object.values(YAKU)]
    .filter((yaku) => !teyaku.has(yaku.name))
    .filter((yaku) => {
      const yakuOpponentHas = getIntersection(opponentCollection, yaku.cards).length
      const yakuNumAvailable = yaku.cards.length - yakuOpponentHas
      return yakuNumAvailable >= yaku.numRequired
    })
    .map((yaku) => ({
      yaku,
      collectedCards: getIntersection(collection, yaku.cards),
      gotPoints: yaku.check(collection),
    }))
    .filter((progress) => progress.collectedCards.length > 0)
}

/**
 * Describe completed yaku for the results modal.
 *
 * @param collectedCards - Winner's captured cards
 * @param completedYaku - Yaku names that scored
 * @returns Name, cards, and points for each yaku
 */
export function getCompleted(collectedCards: Set<CardName>, completedYaku: YakuName[]) {
  const report: CompletedYaku[] = []
  for (const yaku of completedYaku) {
    const yakuInfo = YAKU[yaku]
    report.push({
      name: yaku,
      cards: getIntersection(collectedCards, yakuInfo.cards),
      points: yakuInfo.check(collectedCards),
    })
  }
  return report
}

/**
 * Check a dealt hand or the field for a lucky-hand win or redeal.
 *
 * @param cards - Eight cards
 * @returns Completed teyaku, or null
 */
export function checkForWin(cards: Set<CardName>): CompletedYaku | null {
  let completed: CompletedYaku | null = null
  teyaku.forEach((name) => {
    const points = YAKU[name].check(cards)
    if (points) {
      completed = {
        name,
        cards: YAKU[name].cards,
        points,
      }
    }
  })
  return completed
}

/**
 * Point tsuki-fuda at the cards of `month`. Month 0 clears the yaku.
 *
 * @param month - Round number in a 12-round game, otherwise 0
 * @param reorderFn - Optional artist arrangement
 */
export function updateTsukiFuda(month: number, reorderFn?: (cards: CardName[]) => CardName[]) {
  YAKU['tsuki-fuda'].cards = getCardsOfMonth([...DECK], month)
  if (reorderFn) YAKU['tsuki-fuda'].cards = reorderFn(YAKU['tsuki-fuda'].cards)
}

/**
 * Apply the viewings option to a completed-yaku list.
 *
 * @param yakuList - Yaku names from `checkAll`
 * @param viewings - allow, limited, or none
 * @returns Filtered list
 */
export function applyViewingsOption(yakuList: YakuName[], viewings: ViewingsOption): YakuName[] {
  const filtered = yakuList.filter((yaku) => !viewingYaku.has(yaku))
  if (viewings === 'none') return filtered
  if (viewings === 'limited') return filtered.length ? yakuList : filtered
  return yakuList
}

/**
 * Tag kasu / tan / tane with extra-card counts so upgrades retrigger a decision.
 *
 * @param yakuList - Completed yaku
 * @param collection - Captured cards
 * @returns Tagged names
 */
export function tagCompletedYaku(yakuList: YakuName[], collection: Set<CardName>): string[] {
  return yakuList.map((yaku) => {
    if (yaku === 'kasu' || yaku === 'tan-zaku' || yaku === 'tane-zaku') {
      const extra = YAKU[yaku].find(collection).length - YAKU[yaku].numRequired
      return `${yaku}+${extra}`
    }
    return yaku
  })
}

export { YAKU }
