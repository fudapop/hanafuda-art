import { describe, expect, it } from 'vitest'
import { JAPANESE_CARD_NAMES } from '@fudapop/hanafuda-js/core'
import { CARDS, DECK, getCardsOfMonth } from '../cards'
import { updateTsukiFuda, YAKU } from '../yaku'

describe('DECK calendar order', () => {
  it('matches @fudapop/hanafuda-js month order', () => {
    expect([...DECK]).toEqual([...JAPANESE_CARD_NAMES])
  })

  it('places April wisteria before May iris', () => {
    expect(DECK.indexOf('fuji-ni-kakku')).toBeLessThan(DECK.indexOf('ayame-ni-yatsuhashi'))
    expect(CARDS['fuji-ni-kakku']?.month).toBe(4)
    expect(CARDS['ayame-ni-yatsuhashi']?.month).toBe(5)
  })

  it('derives month from card identity, not from a stale index mapping', () => {
    for (const [index, name] of DECK.entries()) {
      expect(CARDS[name]?.month).toBe(Math.floor(index / 4) + 1)
    }
  })

  it('keeps Japanese names as the identity used by month lookup', () => {
    expect(getCardsOfMonth([...DECK], 4)).toEqual([
      'fuji-ni-kakku',
      'fuji-no-tan',
      'fuji-no-kasu-1',
      'fuji-no-kasu-2',
    ])
    expect(getCardsOfMonth([...DECK], 5)).toEqual([
      'ayame-ni-yatsuhashi',
      'ayame-no-tan',
      'ayame-no-kasu-1',
      'ayame-no-kasu-2',
    ])
  })

  it('points tsuki-fuda at the calendar month cards', () => {
    updateTsukiFuda(4)
    expect(YAKU['tsuki-fuda'].cards).toEqual(getCardsOfMonth([...DECK], 4))
    updateTsukiFuda(0)
  })
})

describe('saved card names', () => {
  it('still resolves months for names stored independently of DECK order', () => {
    const savedSnapshot = {
      hand: {
        p1: ['ayame-ni-yatsuhashi', 'fuji-ni-kakku', 'matsu-ni-tsuru'],
        p2: ['hagi-ni-inoshishi', 'botan-ni-chou'],
      },
      field: ['sakura-ni-maku', 'susuki-ni-tsuki'],
      deck: ['kiri-ni-ho-oh', 'yanagi-ni-ono-no-toufuu'],
    }

    const names = [
      ...savedSnapshot.hand.p1,
      ...savedSnapshot.hand.p2,
      ...savedSnapshot.field,
      ...savedSnapshot.deck,
    ]

    for (const name of names) {
      expect(CARDS[name]?.name).toBe(name)
      expect(CARDS[name]?.month).toBeGreaterThanOrEqual(1)
    }
    expect(CARDS['fuji-ni-kakku']?.month).toBe(4)
    expect(CARDS['ayame-ni-yatsuhashi']?.month).toBe(5)
    expect(CARDS['hagi-ni-inoshishi']?.month).toBe(7)
  })
})
