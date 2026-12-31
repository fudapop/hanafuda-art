import { describe, expect, it } from 'vitest'
import { checkAll as adapterCheckAll, YAKU as adapterYaku } from '../../../frontend/app/utils/yaku'
import { CARDS as adapterCards, DECK as adapterDeck } from '../../../frontend/app/utils/cards'
import { checkAll, CARDS, DECK, YAKU } from '../index'
import type { CardName } from '../cards'

describe('frontend adapters', () => {
  it('re-exports the same deck and card table', () => {
    expect(adapterDeck).toEqual(DECK)
    expect(adapterCards).toEqual(CARDS)
  })

  it('scores through the rules package', () => {
    const collection = new Set<CardName>([
      'matsu-ni-tsuru',
      'sakura-ni-maku',
      'susuki-ni-tsuki',
      'kiku-ni-sakazuki',
    ])
    expect(adapterCheckAll(collection)).toEqual(checkAll(collection))
    expect(adapterYaku).toBe(YAKU)
  })
})
