import { beforeEach, describe, expect, it } from 'vitest'
import { setActivePinia } from 'pinia'
import { useCardHandler } from '~/composables/useCardHandler'
import { DECK, type CardName } from '~/utils/cards'
import { useCardStore } from '../cardStore'
import { useGameDataStore } from '../gameDataStore'
import { usePlayerStore } from '../playerStore'

const P1: CardName[] = [
  'matsu-ni-tsuru',
  'matsu-no-tan',
  'matsu-no-kasu-1',
  'matsu-no-kasu-2',
  'ume-ni-uguisu',
  'ume-no-tan',
  'ume-no-kasu-1',
  'ume-no-kasu-2',
]

const P2: CardName[] = [
  'sakura-ni-maku',
  'sakura-no-tan',
  'sakura-no-kasu-1',
  'sakura-no-kasu-2',
  'ayame-ni-yatsuhashi',
  'ayame-no-tan',
  'ayame-no-kasu-1',
  'ayame-no-kasu-2',
]

const FIELD: CardName[] = [
  'hagi-ni-inoshishi',
  'hagi-no-tan',
  'hagi-no-kasu-1',
  'hagi-no-kasu-2',
  'botan-ni-chou',
  'botan-no-tan',
  'botan-no-kasu-1',
  'botan-no-kasu-2',
]

/** First card of the remainder. dealCards takes 24 cards, so this is the draw. */
const DRAWN: CardName = 'fuji-ni-kakku'

function deckFromOpening(...groups: CardName[][]): CardName[] {
  const opening = groups.flat()
  const used = new Set(opening)
  if (used.size !== opening.length) throw new Error('Opening deal repeats a card')
  const rest = DECK.filter((card) => !used.has(card))
  const deck = [...opening, ...rest]
  if (deck.length !== DECK.length) throw new Error('Opening deal does not cover the deck')
  if (deck[24] !== DRAWN) throw new Error(`Expected ${DRAWN} on top of the deck`)
  return deck
}

function resetSelection() {
  useState<CardName | null>('selected', () => null).value = null
  useState<string | null>('decision', () => null).value = null
  useState<string | null>('calledBy', () => null).value = null
}

describe('discard input lock', () => {
  beforeEach(() => {
    const pinia = useNuxtApp().vueApp.config.globalProperties.$pinia
    if (pinia) setActivePinia(pinia)
    resetSelection()
    useGameDataStore().reset()
    useCardStore().reset()
    usePlayerStore().reset('p1')
  })

  it('rejects a hand tap after a discard until the next select phase', async () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const { useSelectedCard, handlePlayerDiscard, handleCardSelect, useActions } = useCardHandler()
    const selected = useSelectedCard()

    cs.deck = new Set(deckFromOpening(P1, P2, FIELD))
    ds.startRound()
    expect(ds.checkCurrentPhase('select')).toBe(true)
    expect(ds.inputLocked).toBe(false)

    const discarded: CardName = 'matsu-no-kasu-1'
    const tapped: CardName = 'ume-no-kasu-2'
    expect(cs.hand.p1.has(discarded)).toBe(true)
    expect(cs.hand.p1.has(tapped)).toBe(true)
    selected.value = discarded

    await handlePlayerDiscard()
    expect(ds.inputLocked).toBe(true)
    expect(selected.value).toBeNull()
    expect(cs.field.has(discarded)).toBe(true)
    expect(ds.checkCurrentPhase('select')).toBe(true)

    // The old bug accepted this tap, then draw() replaced it.
    handleCardSelect(tapped)
    expect(selected.value).not.toBe(tapped)
    expect(selected.value).toBeNull()
    expect(cs.hand.p1.has(tapped)).toBe(true)

    ds.nextPhase()
    expect(ds.checkCurrentPhase('draw')).toBe(true)
    expect(ds.inputLocked).toBe(true)

    handleCardSelect(tapped)
    expect(selected.value).toBeNull()

    useActions().draw()
    expect(selected.value).toBe(DRAWN)
    expect(selected.value).not.toBe(tapped)
    expect(cs.hand.p1.has(tapped)).toBe(true)

    ds.nextPhase()
    expect(ds.checkCurrentPhase('collect')).toBe(true)
    expect(ds.inputLocked).toBe(true)
    handleCardSelect(tapped)
    expect(selected.value).toBe(DRAWN)

    ds.nextPhase()
    expect(ds.checkCurrentPhase('select')).toBe(true)
    expect(ds.getCurrent.player).toBe('p2')
    expect(ds.inputLocked).toBe(false)

    const p2Card: CardName = 'sakura-ni-maku'
    handleCardSelect(p2Card)
    expect(selected.value).toBe(p2Card)
  })

  it('still accepts a field match while the discard lock is held', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const { useSelectedCard, handleCardSelect } = useCardHandler()
    const selected = useSelectedCard()

    ds.startRound()
    ds.nextPhase()
    expect(ds.checkCurrentPhase('draw')).toBe(true)

    cs.field.clear()
    cs.field.add('hagi-ni-inoshishi')
    cs.deck.add('hagi-no-tan')
    ds.lockInput()
    selected.value = 'hagi-no-tan'

    handleCardSelect('hagi-ni-inoshishi')

    expect(selected.value).toBeNull()
    expect(cs.collection.p1.has('hagi-ni-inoshishi')).toBe(true)
    expect(cs.collection.p1.has('hagi-no-tan')).toBe(true)
    expect(ds.inputLocked).toBe(true)
    expect(ds.checkCurrentPhase('collect')).toBe(true)
  })
})
