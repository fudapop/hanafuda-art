/**
 * Card primitives for hanafuda-art, backed by `@fudapop/hanafuda-js`.
 *
 * Names stay the Japanese romanizations used in saves, Firestore snapshots,
 * and R2 asset paths. `DECK` keeps the current hanafuda-art order so seeded
 * shuffles match recorded games. Card type `plain` is the hanafuda-art name
 * for hanafuda-js `chaff`.
 */

import {
  CARDS as LIB_CARDS,
  findCardIndexByJapaneseName,
  getCardByJapaneseName,
  type Card as LibCard,
} from '@fudapop/hanafuda-js/core'
import { shuffleWith } from './rng'

/** Current hanafuda-art deck order, including `card-back` only as a name union. */
export const DECK = [
  'matsu-ni-tsuru',
  'matsu-no-tan',
  'matsu-no-kasu-1',
  'matsu-no-kasu-2',
  'ume-ni-uguisu',
  'ume-no-tan',
  'ume-no-kasu-1',
  'ume-no-kasu-2',
  'sakura-ni-maku',
  'sakura-no-tan',
  'sakura-no-kasu-1',
  'sakura-no-kasu-2',
  'ayame-ni-yatsuhashi',
  'ayame-no-tan',
  'ayame-no-kasu-1',
  'ayame-no-kasu-2',
  'hagi-ni-inoshishi',
  'hagi-no-tan',
  'hagi-no-kasu-1',
  'hagi-no-kasu-2',
  'botan-ni-chou',
  'botan-no-tan',
  'botan-no-kasu-1',
  'botan-no-kasu-2',
  'fuji-ni-kakku',
  'fuji-no-tan',
  'fuji-no-kasu-1',
  'fuji-no-kasu-2',
  'susuki-ni-tsuki',
  'susuki-ni-kari',
  'susuki-no-kasu-1',
  'susuki-no-kasu-2',
  'kiku-ni-sakazuki',
  'kiku-no-tan',
  'kiku-no-kasu-1',
  'kiku-no-kasu-2',
  'momiji-ni-shika',
  'momiji-no-tan',
  'momiji-no-kasu-1',
  'momiji-no-kasu-2',
  'yanagi-ni-ono-no-toufuu',
  'yanagi-ni-tsubame',
  'yanagi-no-tan',
  'yanagi-no-kasu',
  'kiri-ni-ho-oh',
  'kiri-no-kasu-1',
  'kiri-no-kasu-2',
  'kiri-no-kasu-3',
] as const

export type CardName = (typeof DECK)[number] | 'card-back'

export const CARD_TYPES = ['bright', 'animal', 'ribbon', 'plain'] as const

export type CardType = (typeof CARD_TYPES)[number]

export type FlowerCard = {
  name: CardName
  type: CardType
  month: number
}

function toHanafudaArtType(card: LibCard): CardType {
  return card.type === 'chaff' ? 'plain' : card.type
}

function buildCards(): Record<string, FlowerCard> {
  const cards: Record<string, FlowerCard> = {}
  for (const name of DECK) {
    const lib = getCardByJapaneseName(name)
    if (!lib) throw new Error(`hanafuda-js is missing Japanese name ${name}`)
    cards[name] = {
      name,
      type: toHanafudaArtType(lib),
      month: lib.month,
    }
  }
  return cards
}

export const CARDS: Readonly<Record<string, FlowerCard>> = buildCards()

/**
 * Convert Japanese card names to hanafuda-js indices.
 *
 * @param cards - Japanese card names
 * @returns Card indices, skipping unknown names
 */
export function toCardIndices(cards: Iterable<string>): number[] {
  const indices: number[] = []
  for (const card of cards) {
    const index = findCardIndexByJapaneseName(card)
    if (index !== null) indices.push(index)
  }
  return indices
}

/**
 * Filter cards by type.
 *
 * @param cards - Japanese card names
 * @param cardType - bright, animal, ribbon, or plain
 * @returns Matching cards in input order
 */
export function getCardsOfType(cards: CardName[], cardType: CardType): CardName[] {
  return cards.filter((card) => CARDS[card]?.type === cardType)
}

/**
 * Filter cards by month.
 *
 * @param cards - Japanese card names
 * @param month - Month number 1-12
 * @returns Matching cards in input order
 */
export function getCardsOfMonth(cards: CardName[], month: number): CardName[] {
  return cards.filter((card) => CARDS[card]?.month === month)
}

export type CardsByType = {
  brights: CardName[]
  animals: CardName[]
  ribbons: CardName[]
  plains: CardName[]
}

/**
 * Group cards by type.
 *
 * @param cards - Japanese card names
 * @returns Cards split into the four hanafuda-art piles
 */
export function sortByType(cards: CardName[]): CardsByType {
  return {
    brights: getCardsOfType(cards, 'bright'),
    animals: getCardsOfType(cards, 'animal'),
    ribbons: getCardsOfType(cards, 'ribbon'),
    plains: getCardsOfType(cards, 'plain'),
  }
}

/**
 * Find cards of the same month.
 *
 * @param cards - Cards to search
 * @param matching - Card whose month to match
 * @returns Cards of that month, in input order
 */
export function matchByMonth(cards: CardName[], matching: CardName): CardName[] {
  return getCardsOfMonth(cards, CARDS[matching]?.month ?? 0)
}

/**
 * Unseeded shuffle used by the live table. Same algorithm as `shuffleWith`.
 *
 * @param deck - Cards to shuffle
 * @returns New shuffled array
 */
export function shuffle(deck: CardName[]): CardName[] {
  return shuffleWith(deck, Math.random)
}

export { LIB_CARDS }
