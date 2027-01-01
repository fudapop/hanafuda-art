import { describe, expect, it } from 'vitest'
import { DECK, type CardName } from '~/utils/cards'
import {
  announceMove,
  applyMoveToDisplay,
  cloneDisplayState,
  motionDuration,
  stackedDeckState,
} from '../nextTableMotion'

const card = (index: number) => DECK[index] as CardName

describe('next table motion', () => {
  it('starts the deal from a full deck stack', () => {
    const stacked = stackedDeckState()
    expect(stacked.deck).toHaveLength(48)
    expect(stacked.hands.p1).toHaveLength(0)
    expect(stacked.field).toHaveLength(0)
  })

  it('moves a discarded hand card onto the field and leaves the rest of the hand', () => {
    const start = stackedDeckState()
    start.deck = DECK.slice(2) as CardName[]
    start.hands.p1 = [card(0), card(1)]
    const next = applyMoveToDisplay(
      start,
      { type: 'play-from-hand', player: 'p1', cards: [card(0)], from: 'hand.p1', to: 'field' },
      start,
    )
    expect(next.hands.p1).toEqual([card(1)])
    expect(next.field).toEqual([card(0)])
  })

  it('reveals a draw, then captures the matched cards', () => {
    const drawn = card(10)
    const fieldCard = card(11)
    const start = cloneDisplayState({
      hands: { p1: [], p2: [] },
      field: [fieldCard],
      deck: [drawn],
      collections: { p1: [], p2: [] },
      staged: [],
      selected: null,
    })
    const revealed = applyMoveToDisplay(
      start,
      { type: 'draw-from-deck', player: 'p1', cards: [drawn], from: 'deck', to: 'staged' },
      start,
    )
    expect(revealed.selected).toBe(drawn)
    expect(revealed.deck).toHaveLength(0)

    const matched = applyMoveToDisplay(
      revealed,
      { type: 'match', player: 'p1', cards: [drawn, fieldCard], from: 'deck', to: 'staged' },
      revealed,
    )
    const captured = applyMoveToDisplay(
      matched,
      {
        type: 'capture-to-collection',
        player: 'p1',
        cards: [drawn, fieldCard],
        from: 'staged',
        to: 'collection.p1',
      },
      matched,
    )
    expect(captured.field).toHaveLength(0)
    expect(captured.collections.p1).toEqual([drawn, fieldCard])
    expect(captured.staged).toHaveLength(0)
  })

  it('uses a short fade when the player prefers reduced motion', () => {
    expect(motionDuration(true)).toBe(80)
    expect(motionDuration(false)).toBe(320)
    expect(announceMove({ type: 'capture-to-collection', cards: [card(0)] })).toContain('Captured')
  })
})
