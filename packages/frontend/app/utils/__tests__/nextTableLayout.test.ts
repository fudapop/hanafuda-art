import { describe, expect, it } from 'vitest'
import { DECK, type CardName } from '~/utils/cards'
import { layoutTableCards, resolveTableCardSize } from '../nextTableLayout'

const hand = (start: number) => DECK.slice(start, start + 8) as CardName[]

describe('next table layout', () => {
  it('places every card once and keeps a stable pose per name', () => {
    const poses = layoutTableCards({
      width: 900,
      height: 640,
      cardHeight: 96,
      self: 'p1',
      state: {
        hands: { p1: hand(0), p2: hand(8) },
        field: DECK.slice(16, 24) as CardName[],
        deck: DECK.slice(24) as CardName[],
        collections: { p1: [], p2: [] },
        staged: [],
        selected: null,
      },
    })

    expect(poses).toHaveLength(48)
    expect(new Set(poses.map((pose) => pose.card)).size).toBe(48)
    expect(poses.find((pose) => pose.card === DECK[0])?.zone).toBe('hand-self')
    expect(poses.find((pose) => pose.card === DECK[0])!.y).toBeLessThan(640 - 88)
    expect(poses.find((pose) => pose.card === DECK[8])?.zone).toBe('hand-opponent')
    expect(poses.find((pose) => pose.card === DECK[8])?.faceUp).toBe(false)
    expect(poses.find((pose) => pose.card === DECK[16])?.zone).toBe('field')
    expect(poses.find((pose) => pose.card === DECK[16])!.y).toBeGreaterThan(180)
    expect(poses.find((pose) => pose.card === DECK[24])?.zone).toBe('deck')
    expect(poses.find((pose) => pose.card === DECK[24])!.x).toBeGreaterThan(120)
  })

  it('moves a captured card to the collection without dropping it', () => {
    const captured = DECK[0] as CardName
    const poses = layoutTableCards({
      width: 390,
      height: 720,
      cardHeight: 64,
      self: 'p1',
      state: {
        hands: { p1: hand(1), p2: hand(8) },
        field: DECK.slice(16, 23) as CardName[],
        deck: DECK.slice(24) as CardName[],
        collections: { p1: [captured], p2: [] },
        staged: [],
        selected: null,
      },
    })

    const pose = poses.find((item) => item.card === captured)
    expect(pose?.zone).toBe('collection-self')
    expect(poses).toHaveLength(48)
  })

  it('keeps a revealed draw face-up when hydration leaves it in the deck', () => {
    const drawn = DECK[24] as CardName
    const poses = layoutTableCards({
      width: 390,
      height: 720,
      cardHeight: 64,
      self: 'p1',
      state: {
        hands: { p1: hand(0), p2: hand(8) },
        field: DECK.slice(16, 24) as CardName[],
        deck: DECK.slice(24) as CardName[],
        collections: { p1: [], p2: [] },
        staged: [],
        selected: drawn,
      },
    })

    const pose = poses.find((item) => item.card === drawn)
    expect(pose?.faceUp).toBe(true)
    expect(pose?.zone).toBe('field')
  })

  it('keeps every card inside a narrow board', () => {
    const width = 320
    const height = 560
    const size = resolveTableCardSize({ width, height, cardHeight: 140 })
    const poses = layoutTableCards({
      width,
      height,
      cardHeight: 140,
      self: 'p1',
      state: {
        hands: { p1: hand(0), p2: hand(8) },
        field: DECK.slice(16, 24) as CardName[],
        deck: DECK.slice(24) as CardName[],
        collections: { p1: [DECK[0] as CardName], p2: [DECK[8] as CardName] },
        staged: [],
        selected: null,
      },
    })

    for (const pose of poses) {
      expect(pose.x).toBeGreaterThanOrEqual(0)
      expect(pose.y).toBeGreaterThanOrEqual(0)
      expect(pose.x + size.width).toBeLessThanOrEqual(width)
      expect(pose.y + size.height).toBeLessThanOrEqual(height)
    }
  })

  it('uses the same clamped card size the short board layout places', () => {
    const width = 667
    const height = 320
    const size = resolveTableCardSize({ width, height, cardHeight: 96 })
    const poses = layoutTableCards({
      width,
      height,
      cardHeight: 96,
      self: 'p1',
      state: {
        hands: { p1: hand(0), p2: hand(8) },
        field: DECK.slice(16, 24) as CardName[],
        deck: DECK.slice(24) as CardName[],
        collections: { p1: [], p2: [] },
        staged: [],
        selected: null,
      },
    })

    expect(size.height).toBe(64)
    expect(size.width).toBeCloseTo(64 * (2 / 3))
    for (const pose of poses) {
      expect(pose.x + size.width).toBeLessThanOrEqual(width)
      expect(pose.y + size.height).toBeLessThanOrEqual(height)
    }

    const selfHand = poses.filter((pose) => pose.zone === 'hand-self')
    const fieldPoses = poses.filter((pose) => pose.zone === 'field')
    const handTop = Math.min(...selfHand.map((pose) => pose.y))
    for (const pose of fieldPoses) {
      expect(pose.y + size.height).toBeLessThanOrEqual(handTop)
      expect(pose.x).toBeGreaterThanOrEqual(300)
    }
    expect(poses.find((pose) => pose.zone === 'deck')!.x).toBeGreaterThanOrEqual(300)
  })

  it('keeps a drawn card above the field so it does not cover a match', () => {
    const drawn = DECK[20] as CardName
    const fieldCard = DECK[21] as CardName
    const poses = layoutTableCards({
      width: 1280,
      height: 640,
      cardHeight: 96,
      self: 'p1',
      state: {
        hands: { p1: hand(0), p2: hand(8) },
        field: [fieldCard],
        deck: DECK.slice(22) as CardName[],
        collections: { p1: [], p2: [] },
        staged: [drawn],
        selected: drawn,
      },
    })
    const drawnPose = poses.find((pose) => pose.card === drawn)
    const fieldPose = poses.find((pose) => pose.card === fieldCard)
    expect(drawnPose && fieldPose).toBeTruthy()
    expect(drawnPose!.y + 96).toBeLessThanOrEqual(fieldPose!.y)
  })
})
