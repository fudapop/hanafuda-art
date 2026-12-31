import { beforeEach, it, describe, expect } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { CARDS, type CardName } from '~/utils/cards'
import { useCardStore } from '../cardStore'

describe('CardStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('initializes deck of 48 cards', () => {
    const store = useCardStore()
    expect(store.deck).toHaveProperty('size', 48)
  })

  describe('accurately tracks deck size', () => {
    it('using cardsInPlay/cardsCollected', () => {
      const store = useCardStore()
      store.dealCards()
      expect(new Set(store.cardsInPlay.concat(store.cardsCollected)).size).toBe(48)
    })
    it('using integrityCheck', () => {
      const store = useCardStore()
      store.deck.clear()
      expect(store.integrityCheck).toBe(false)
    })
  })

  describe('maintains deck integrity', () => {
    it('after initial deal', () => {
      const store = useCardStore()
      store.dealCards()
      expect(store.deck).toHaveProperty('size', 24)
      expect(store.integrityCheck).toBe(true)
    })
    it('after drawing from the deck', () => {
      const store = useCardStore()
      const card = store.revealCard()
      store.discard(card, 'p1')
      expect(store.deck).toHaveProperty('size', 47)
      expect(store.field).toHaveProperty('size', 1)
      expect(store.integrityCheck).toBe(true)
    })
    it('after discarding a card', () => {
      const store = useCardStore()
      store.dealCards()
      const card = [...store.hand.p1][0]
      expect(card).toBeTypeOf('string')
      store.discard(card, 'p1')
      expect(store.hand.p1).toHaveProperty('size', 7)
      expect(store.field).toHaveProperty('size', 9)
      expect(store.integrityCheck).toBe(true)
    })
    it('after collecting cards', () => {
      const store = useCardStore()
      store.dealCards()
      const cards = [[...store.hand.p1][0], [...store.field][0]]
      store.stageForCollection(cards)
      expect(store.staged).toHaveProperty('size', 2)
      store.collectCards('p1')
      expect(store.staged.size).toBe(0)
      expect(store.field).toHaveProperty('size', 7)
      expect(store.collection.p1).toHaveProperty('size', 2)
      expect(store.integrityCheck).toBe(true)
    })
  })

  describe('saved games and multiplayer snapshots', () => {
    it('loads Japanese card names from an in-progress snapshot after the deck reorder', async () => {
      const store = useCardStore()
      const snapshot = {
        hand: {
          p1: ['fuji-ni-kakku', 'ayame-ni-yatsuhashi', 'matsu-ni-tsuru'] as CardName[],
          p2: ['hagi-ni-inoshishi', 'botan-ni-chou'] as CardName[],
        },
        collection: {
          p1: ['sakura-ni-maku'] as CardName[],
          p2: ['susuki-ni-tsuki'] as CardName[],
        },
        field: ['ume-ni-uguisu', 'kiku-ni-sakazuki'] as CardName[],
        deck: ['momiji-ni-shika', 'yanagi-ni-ono-no-toufuu', 'kiri-ni-ho-oh'] as CardName[],
        staged: [] as CardName[],
      }

      store.$patch((state) => {
        state.hand.p1 = new Set(snapshot.hand.p1)
        state.hand.p2 = new Set(snapshot.hand.p2)
        state.collection.p1 = new Set(snapshot.collection.p1)
        state.collection.p2 = new Set(snapshot.collection.p2)
        state.field = new Set(snapshot.field)
        state.deck = new Set(snapshot.deck)
        state.staged = new Set(snapshot.staged)
      })

      const exported = await store.exportSerializedState(undefined, 'snapshot-game')
      store.reset()
      const loaded = await store.importSerializedState(exported, undefined, 'snapshot-game')

      expect(loaded).toBe(true)
      expect([...store.hand.p1]).toEqual(snapshot.hand.p1)
      expect([...store.hand.p2]).toEqual(snapshot.hand.p2)
      expect([...store.collection.p1]).toEqual(snapshot.collection.p1)
      expect([...store.field]).toEqual(snapshot.field)
      expect([...store.deck]).toEqual(snapshot.deck)
      expect(CARDS['fuji-ni-kakku']?.month).toBe(4)
      expect(CARDS['ayame-ni-yatsuhashi']?.month).toBe(5)
      expect(CARDS['hagi-ni-inoshishi']?.month).toBe(7)
    })
  })

  describe('normalizeState', () => {
    it('removes collected cards from all other zones', () => {
      const store = useCardStore()

      // Take a concrete card from the initial deck
      const card = [...store.deck][0]

      // Force an inconsistent state: card appears in p2 hand and p1 collection
      store.deck.delete(card)
      store.hand.p2.add(card)
      store.collection.p1.add(card)

      // Sanity check precondition
      expect(store.hand.p2.has(card)).toBe(true)
      expect(store.collection.p1.has(card)).toBe(true)

      store.normalizeState()

      // Card should remain only in the collection
      expect(store.collection.p1.has(card)).toBe(true)
      expect(store.hand.p1.has(card)).toBe(false)
      expect(store.hand.p2.has(card)).toBe(false)
      expect(store.field.has(card)).toBe(false)
      expect(store.deck.has(card)).toBe(false)
      expect(store.staged.has(card)).toBe(false)
    })
  })
})
