import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCardHandler } from '~/composables/useCardHandler'
import { useDecisionHandler } from '~/composables/useDecisionHandler'
import { hydrateRulesStateFromStores } from '~/utils/rulesBridge'
import { DECK, getCardsOfMonth, type CardName } from '~/utils/cards'
import { updateTsukiFuda, YAKU } from '~/utils/yaku'
import { useCardStore } from '~~/stores/cardStore'
import { useConfigStore } from '~~/stores/configStore'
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

  it('records a two-match hand play through play plus match', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const { useSelectedCard, handleCardSelect } = useCardHandler()
    const p1: CardName[] = [...P1.slice(0, 7), 'fuji-no-kasu-1']
    const field: CardName[] = [...FIELD.slice(0, 6), 'fuji-no-tan', 'fuji-ni-kakku']
    cs.deck = new Set(deckFromOpening(p1, P2, field))
    ds.startRound()

    useSelectedCard().value = 'fuji-no-kasu-1'
    expect(hydrateRulesStateFromStores().phase).toBe('select')
    handleCardSelect('fuji-no-tan')

    const rules = useRulesStore()
    expect(rules.moveHistory.some((move) => move.type === 'play-from-hand')).toBe(true)
    expect(rules.moveHistory.some((move) => move.type === 'match')).toBe(true)
    expect(cs.staged.has('fuji-no-kasu-1')).toBe(true)
    expect(cs.staged.has('fuji-no-tan')).toBe(true)
  })

  it('records stop and koi-koi decisions after collect resyncs', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    cs.deck = new Set(deckFromOpening(P1, P2, FIELD))
    ds.startRound()
    ds.saveResult({ winner: 'p1', score: 5 })
    useRulesStore().syncFromStores()

    const decision = useState<string | null>('decision', () => null)
    decision.value = 'pending'
    useDecisionHandler().callStop()

    expect(
      useRulesStore().moveHistory.some(
        (move) => move.type === 'koi-koi-decision' && move.choice === 'stop',
      ),
    ).toBe(true)

    ds.startRound()
    ds.saveResult({ winner: 'p1', score: 5 })
    decision.value = 'pending'
    useDecisionHandler().callKoikoi()
    expect(
      useRulesStore().moveHistory.some(
        (move) => move.type === 'koi-koi-decision' && move.choice === 'koi-koi',
      ),
    ).toBe(true)
  })

  it('keeps the arranged tsuki-fuda cards after a rules sync', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const config = useConfigStore()
    config.maxRounds = 12
    cs.deck = new Set(deckFromOpening(P1, P2, FIELD))
    ds.startRound()

    const monthCards = getCardsOfMonth([...DECK], 1)
    const arranged = monthCards.toReversed()
    updateTsukiFuda(1, (cards) => cards.toReversed())
    expect(YAKU['tsuki-fuda'].cards).toEqual(arranged)

    useRulesStore().syncFromStores()
    expect(YAKU['tsuki-fuda'].cards).toEqual(arranged)

    updateTsukiFuda(0)
    config.maxRounds = 3
  })
})
