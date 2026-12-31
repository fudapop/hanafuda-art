import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCardHandler } from '~/composables/useCardHandler'
import { hydrateRulesStateFromStores } from '~/utils/rulesBridge'
import { DECK, type CardName } from '~/utils/cards'
import { useCardStore } from '~~/stores/cardStore'
import { useGameDataStore } from '~~/stores/gameDataStore'
import { usePlayerStore } from '~~/stores/playerStore'
import { useRulesStore } from '~~/stores/rulesStore'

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

function deckFromOpening(...groups: CardName[][]): CardName[] {
  const opening = groups.flat()
  const used = new Set(opening)
  const rest = DECK.filter((card) => !used.has(card))
  return [...opening, ...rest]
}

describe('rules bridge', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useState<CardName | null>('selected', () => null).value = null
    useState<string | null>('decision', () => null).value = null
    useState('is-multiplayer-game', () => false).value = false
    useGameDataStore().reset()
    useCardStore().reset()
    usePlayerStore().reset('p1')
    useRulesStore().reset()
  })

  it('hydrates Japanese card names from the dealt stores', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    cs.deck = new Set(deckFromOpening(P1, P2, FIELD))
    ds.startRound()

    const state = hydrateRulesStateFromStores()
    expect(state.hands.p1).toEqual(P1)
    expect(state.hands.p2).toEqual(P2)
    expect(state.field).toEqual(FIELD)
    expect(state.deck[0]).toBe('fuji-ni-kakku')
    expect(state.phase).toBe('select')
    expect(useRulesStore().lastMoves[0]?.type).toBe('deal')
  })

  it('records play and draw moves while the table still stages captures', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const { useSelectedCard, handlePlayerDiscard, useActions } = useCardHandler()
    cs.deck = new Set(deckFromOpening(P1, P2, FIELD))
    ds.startRound()

    useSelectedCard().value = 'matsu-no-kasu-1'
    void handlePlayerDiscard()

    const rules = useRulesStore()
    expect(rules.lastMoves.some((move) => move.type === 'play-from-hand')).toBe(true)
    expect(cs.field.has('matsu-no-kasu-1')).toBe(true)
    expect(cs.hand.p1.has('matsu-no-kasu-1')).toBe(false)

    ds.nextPhase()
    useActions().draw()
    expect(useSelectedCard().value).toBe('fuji-ni-kakku')
    expect(rules.lastMoves.some((move) => move.type === 'draw-from-deck')).toBe(true)
    // The current table still peeks; the drawn card stays in the deck until resolve.
    expect(cs.deck.has('fuji-ni-kakku')).toBe(true)
  })

  it('does not drive multiplayer turns through the rules session', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const { useSelectedCard, handlePlayerDiscard } = useCardHandler()
    cs.deck = new Set(deckFromOpening(P1, P2, FIELD))
    ds.startRound()
    useRulesStore().reset()
    useState('is-multiplayer-game', () => false).value = true

    useSelectedCard().value = 'matsu-no-kasu-1'
    void handlePlayerDiscard()

    expect(useRulesStore().lastMoves).toEqual([])
    expect(cs.field.has('matsu-no-kasu-1')).toBe(true)
  })
})
