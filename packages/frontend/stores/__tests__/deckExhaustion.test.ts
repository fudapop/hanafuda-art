import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAutoplay } from '~/composables/useAutoplay'
import { useCardHandler } from '~/composables/useCardHandler'
import { useDecisionHandler } from '~/composables/useDecisionHandler'
import { matchByMonth, type CardName } from '~/utils/cards'
import { useCardStore } from '../cardStore'
import { useGameDataStore } from '../gameDataStore'
import { usePlayerStore, type PlayerKey } from '../playerStore'

/**
 * Play the current player's selected card, then advance one phase.
 * One full turn is: hand card, draw, drawn card, collect, advance.
 */
function playSelected(card: CardName) {
  const cs = useCardStore()
  const ds = useGameDataStore()
  const player = ds.getCurrent.player as PlayerKey
  const matches = matchByMonth(
    [...cs.field].filter((fieldCard) => !cs.staged.has(fieldCard)),
    card,
  )

  if (matches.length === 1 || matches.length === 3) {
    cs.stageForCollection([card, ...matches])
  } else if (matches.length === 2) {
    cs.stageForCollection([card, matches[0]!])
  } else {
    cs.discard(card, player)
  }
  ds.nextPhase()
}

/**
 * Both hands empty, 8 cards left in the deck, active player in the collect
 * phase. That is the position after the last card of the round is played.
 */
function reachLastCard(player: PlayerKey) {
  const cs = useCardStore()
  const ds = useGameDataStore()
  const ps = usePlayerStore()

  ds.startRound()
  cs.hand.p1.clear()
  cs.hand.p2.clear()
  const leftover = [...cs.deck].slice(0, 8)
  cs.deck.clear()
  cs.addCards(leftover, cs.deck)

  expect(cs.handsEmpty).toBe(true)
  expect(cs.deck.size).toBe(8)

  // select -> draw -> collect. The turn has not passed to the other player.
  ds.nextPhase()
  ds.nextPhase()
  expect(ds.checkCurrentPhase('collect')).toBe(true)
  expect(ds.roundOver).toBe(false)

  if (ps.activePlayer.id !== player) ps.toggleActivePlayer()
  expect(ds.getCurrent.player).toBe(player)
}

function resetDecision() {
  const decision = useState<string | null>('decision', () => null)
  decision.value = null
}

describe('deck exhaustion', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetDecision()
  })

  afterEach(() => {
    resetDecision()
    vi.useRealTimers()
  })

  it('ends the round in a draw when both hands are empty, with cards still in the deck', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const { draw } = useCardHandler().useActions()

    ds.startRound()
    expect(cs.hand.p1.size).toBe(8)
    expect(cs.hand.p2.size).toBe(8)
    expect(cs.deck.size).toBe(24)

    let safety = 0
    while (!ds.roundOver && safety < 40) {
      safety++
      const player = ds.getCurrent.player as PlayerKey
      const [card] = [...cs.hand[player]]
      if (!card) break
      playSelected(card)
      if (ds.roundOver) break

      expect(() => draw()).not.toThrow()
      if (ds.roundOver) break

      const revealed = useCardHandler().useSelectedCard().value
      expect(revealed).toBeTruthy()
      playSelected(revealed!)
      if (ds.roundOver) break

      if (cs.staged.size) cs.collectCards(ds.getCurrent.player)
      ds.nextPhase()
    }

    // 8 cards each. Turn 9 is the next select, which used to keep drawing.
    // The leftover deck (8 cards) was then emptied over the following turns,
    // and the next draw threw "No card revealed" around turn 13.
    expect(ds.roundOver).toBe(true)
    expect(ds.getCurrent.result?.winner).toBeNull()
    expect(ds.getCurrent.result?.score).toBe(0)
    expect(ds.turnCounter).toBe(9)
    expect(cs.handsEmpty).toBe(true)
    expect(cs.deck.size).toBe(8)
    expect(() => draw()).not.toThrow()
  })

  it('replaces an earlier koi-koi score with a draw when the hands run out', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()

    ds.startRound()
    ds.saveResult({ winner: 'p1', score: 5 })
    cs.hand.p1.clear()
    cs.hand.p2.clear()

    ds.nextPhase()
    ds.nextPhase()
    ds.nextPhase()

    expect(ds.roundOver).toBe(true)
    expect(ds.exhaustedDraw).toBe(true)
    expect(ds.getCurrent.result?.winner).toBeNull()
    expect(ds.getCurrent.result?.score).toBe(0)
  })

  it.each(['p2', 'p1'] as const)(
    'scores the yaku when %s stops after completing it with the last card',
    (player) => {
      const ds = useGameDataStore()
      reachLastCard(player)
      ds.saveResult({ winner: player, score: 5 })
      useDecisionHandler().callStop()

      // The next select is what used to see two empty hands and save a draw
      // over the yaku. Multiplayer round-end snapshots persist this history.
      ds.nextPhase()

      expect(ds.roundOver).toBe(true)
      expect(ds.exhaustedDraw).toBe(false)
      expect(ds.getCurrent.result?.winner).toBe(player)
      expect(ds.getCurrent.result?.score).toBeGreaterThan(0)

      const snapshot = JSON.parse(ds.exportSerializedState()) as {
        roundOver: boolean
        roundHistory: { winner: PlayerKey | null; score: number }[]
      }
      expect(snapshot.roundOver).toBe(true)
      expect(snapshot.roundHistory.at(-1)?.winner).toBe(player)
      expect(snapshot.roundHistory.at(-1)?.score).toBeGreaterThan(0)
    },
  )

  it('stops an empty cpu hand without deliberating or calling koi-koi', async () => {
    const ds = useGameDataStore()
    const cs = useCardStore()
    reachLastCard('p2')
    ds.saveResult({ winner: 'p2', score: 5 })
    expect(cs.handNotEmpty('p2')).toBe(false)

    const decision = useState<'stop' | 'koikoi' | 'pending' | null>('decision', () => null)
    decision.value = 'pending'
    const random = vi.spyOn(Math, 'random').mockReturnValue(0)
    vi.useFakeTimers()
    try {
      const pending = useAutoplay().autoDecision()
      await vi.advanceTimersByTimeAsync(500)
      await pending

      const actions = ds.eventHistory.flatMap((event) =>
        event.type === 'player' ? [event.action] : [],
      )
      expect(actions).toContain('stop')
      expect(actions).not.toContain('koi-koi')
      expect(decision.value).toBe('stop')
      expect(ds.roundOver).toBe(true)
      expect(ds.exhaustedDraw).toBe(false)
      expect(ds.getCurrent.result?.winner).toBe('p2')
      expect(ds.getCurrent.result?.score).toBeGreaterThan(0)
    } finally {
      random.mockRestore()
      vi.useRealTimers()
    }
  })

  it('clears a stop left open when the player leaves before the next game', () => {
    const ds = useGameDataStore()
    const cs = useCardStore()
    const { callStop, cleanup, stopIsCalled } = useDecisionHandler()

    ds.startRound()
    callStop()
    ds.endRound()
    // nextRound schedules the reset watcher. Leaving the page stops that
    // watcher before it flushes, which used to keep decision === 'stop'.
    ds.nextRound()
    cleanup()

    expect(stopIsCalled.value).toBe(false)

    ds.startRound()
    expect(cs.hand.p1.size).toBe(8)
    expect(cs.hand.p2.size).toBe(8)
    expect(ds.getCurrent.result).toBeUndefined()
    if (stopIsCalled.value && ds.getCurrent.result) ds.endRound()
    ds.nextPhase()

    expect(ds.roundOver).toBe(false)
    expect(ds.exhaustedDraw).toBe(false)
    expect(cs.hand.p1.size).toBe(8)

    // Reinstall the shared reset watcher for later tests.
    useDecisionHandler()
  })

  it('clears a leftover stop when the next round starts', () => {
    const ds = useGameDataStore()
    const decision = useState<string | null>('decision', () => null)
    decision.value = 'stop'

    ds.startRound()

    expect(decision.value).toBeNull()
    expect(ds.roundOver).toBe(false)
    expect(useCardStore().hand.p1.size).toBe(8)
    ds.nextPhase()
    expect(ds.roundOver).toBe(false)
  })

  it('does not keep sleeping after a last-card yaku is already showing', async () => {
    const ds = useGameDataStore()
    const cs = useCardStore()
    const ps = usePlayerStore()
    ds.startRound()
    if (ps.activePlayer.id !== 'p2') ps.toggleActivePlayer()
    cs.hand.p2.clear()
    const decision = useState<'stop' | 'koikoi' | 'pending' | null>('decision', () => null)
    decision.value = 'pending'

    vi.useFakeTimers()
    try {
      let settled = false
      const pending = useAutoplay()
        .playTurn()
        .then(() => {
          settled = true
        })
      await vi.advanceTimersByTimeAsync(500)
      expect(settled).toBe(true)
      expect(ds.roundOver).toBe(false)
      await pending
    } finally {
      vi.useRealTimers()
    }
  })

  it('still ends in a draw when the last card completes no yaku', () => {
    const ds = useGameDataStore()
    reachLastCard('p2')

    ds.nextPhase()

    expect(ds.roundOver).toBe(true)
    expect(ds.exhaustedDraw).toBe(true)
    expect(ds.getCurrent.result?.winner).toBeNull()
    expect(ds.getCurrent.result?.score).toBe(0)
    expect(useCardStore().deck.size).toBe(8)
  })

  it('ends the round instead of throwing when a draw finds an empty deck', () => {
    const cs = useCardStore()
    const ds = useGameDataStore()
    const { draw } = useCardHandler().useActions()

    ds.startRound()
    ds.nextPhase()
    expect(ds.checkCurrentPhase('draw')).toBe(true)
    cs.deck.clear()

    expect(() => draw()).not.toThrow()
    expect(ds.roundOver).toBe(true)
    expect(ds.exhaustedDraw).toBe(true)
    expect(ds.getCurrent.result?.winner).toBeNull()
  })
})
