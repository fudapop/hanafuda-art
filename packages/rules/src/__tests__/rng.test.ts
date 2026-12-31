import { describe, expect, it } from 'vitest'
import { DECK } from '../cards'
import { deal } from '../deal'
import { createRng, shuffleWith } from '../rng'

const CARD_COUNT = DECK.length
const TRIALS = 4800
/** 48 positions × 47 df. Mean 2256, sd ≈ 67. Old bias is thousands above this. */
const CHI_SQUARE_LIMIT = 2700

/**
 * Previous live shuffle: `Math.random() * (remaining - 1)`, which never
 * selected the last remaining card until one card was left.
 */
function biasedShuffle<T>(deck: readonly T[], random: () => number): T[] {
  const cards = [...deck]
  const shuffledCards: T[] = []
  while (cards.length > 0) {
    const index = Math.floor(random() * (cards.length - 1))
    const randomCard = cards.splice(index, 1)
    if (randomCard[0] !== undefined) shuffledCards.push(randomCard[0])
  }
  return shuffledCards
}

function positionChiSquare(
  shuffle: (random: () => number) => readonly string[],
): number {
  const counts = Array.from({ length: CARD_COUNT }, () => Array<number>(CARD_COUNT).fill(0))
  const indexByName = new Map(DECK.map((name, index) => [name, index]))

  for (let trial = 0; trial < TRIALS; trial++) {
    const rng = createRng(trial + 1)
    const shuffled = shuffle(rng.next)
    shuffled.forEach((card, position) => {
      const cardIndex = indexByName.get(card as (typeof DECK)[number])
      if (cardIndex === undefined) throw new Error(`Unknown card ${card}`)
      counts[position]![cardIndex]! += 1
    })
  }

  const expected = TRIALS / CARD_COUNT
  let chiSquare = 0
  for (const row of counts) {
    for (const observed of row) {
      const delta = observed - expected
      chiSquare += (delta * delta) / expected
    }
  }
  return chiSquare
}

describe('seeded rng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()])
  })

  it('deals the same opening for the same seed', () => {
    const first = deal(7)
    const second = deal(7)
    expect(first.state.hands).toEqual(second.state.hands)
    expect(first.state.field).toEqual(second.state.field)
    expect(first.state.deck).toEqual(second.state.deck)
  })

  it('shuffles all 48 cards', () => {
    const rng = createRng(1)
    const shuffled = shuffleWith([...DECK], rng.next)
    expect(shuffled).toHaveLength(48)
    expect(new Set(shuffled).size).toBe(48)
  })

  it('does not mutate the input deck', () => {
    const original = [...DECK]
    shuffleWith(original, createRng(3).next)
    expect(original).toEqual([...DECK])
  })
})

describe('shuffle fairness', () => {
  it('keeps position frequencies close to uniform', () => {
    const chiSquare = positionChiSquare((random) => shuffleWith([...DECK], random))
    expect(chiSquare).toBeLessThan(CHI_SQUARE_LIMIT)
  })

  it('rejects the previous biased shuffle with the same chi-square check', () => {
    const chiSquare = positionChiSquare((random) => biasedShuffle([...DECK], random))
    expect(chiSquare).toBeGreaterThan(CHI_SQUARE_LIMIT)
  })

  it('lets the last unshuffled card appear in the first position', () => {
    const lastCard = DECK[DECK.length - 1]!
    let seen = 0
    for (let seed = 1; seed <= 400; seed++) {
      if (shuffleWith([...DECK], createRng(seed).next)[0] === lastCard) seen++
    }
    expect(seen).toBeGreaterThan(0)
  })
})
