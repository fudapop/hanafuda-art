import { describe, expect, it } from 'vitest'
import { DECK } from '../cards'
import { deal } from '../deal'
import { createRng, shuffleWith } from '../rng'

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
})
