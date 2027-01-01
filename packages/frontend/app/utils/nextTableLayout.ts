/**
 * Place every hanafuda card on the motion table from rules-engine zones.
 *
 * Positions are pixel offsets from the board origin. The card element itself
 * stays mounted; only the transform changes when a card moves to another zone.
 */

import { CARDS, DECK, sortByType, type CardName } from '~/utils/cards'
import type { GameState, PlayerKey } from '@hanafuda/rules'

export type TableZone =
  | 'hand-self'
  | 'hand-opponent'
  | 'field'
  | 'deck'
  | 'collection-self'
  | 'collection-opponent'

export type CardPose = {
  card: CardName
  zone: TableZone
  x: number
  y: number
  z: number
  faceUp: boolean
}

export type TableLayoutInput = {
  width: number
  height: number
  cardHeight: number
  self: PlayerKey
  state: Pick<GameState, 'hands' | 'field' | 'deck' | 'collections' | 'staged' | 'selected'>
}

export type TableCardSize = {
  width: number
  height: number
}

function cardWidth(cardHeight: number) {
  return cardHeight * (2 / 3)
}

/**
 * Resolve the card size that both layout and rendering use.
 *
 * Preferred height shrinks on short or narrow boards so every zone still fits.
 *
 * @param input - Board size and preferred card height
 * @returns Pixel width and height for every card on the table
 * @throws Never.
 */
export function resolveTableCardSize(input: {
  width: number
  height: number
  cardHeight: number
}): TableCardSize {
  const boardW = Math.max(input.width, 1)
  const boardH = Math.max(input.height, 1)
  const height = Math.min(
    Math.max(input.cardHeight, 28),
    Math.max(28, boardH / 5),
    Math.max(28, (boardW - 16) / 4),
  )
  return { width: cardWidth(height), height }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function row(
  cards: CardName[],
  originX: number,
  y: number,
  gap: number,
  zone: TableZone,
  faceUp: boolean,
  zBase: number,
): CardPose[] {
  return cards.map((card, index) => ({
    card,
    zone,
    x: originX + index * gap,
    y,
    z: zBase + index,
    faceUp,
  }))
}

/**
 * Compute a pose for every card in the deck.
 *
 * @param input - Board size, local player, and rules zones
 * @returns One pose per card name
 * @throws Never.
 */
export function layoutTableCards(input: TableLayoutInput): CardPose[] {
  const opponent: PlayerKey = input.self === 'p1' ? 'p2' : 'p1'
  const boardW = Math.max(input.width, 1)
  const boardH = Math.max(input.height, 1)
  const { width, height } = resolveTableCardSize(input)
  const bottomInset = Math.min(88, boardH * 0.18)
  const playBottom = boardH - bottomInset
  const poses = new Map<CardName, CardPose>()

  const place = (pose: CardPose) => {
    poses.set(pose.card, {
      ...pose,
      x: clamp(pose.x, 0, boardW - width),
      y: clamp(pose.y, 0, boardH - height),
    })
  }

  const oppHand = input.state.hands[opponent]
  const selfHand = input.state.hands[input.self]
  const oppGap = Math.min(width * 0.55, (boardW - width - 16) / Math.max(oppHand.length, 1))
  const selfGap = Math.min(width * 0.72, (boardW - width - 16) / Math.max(selfHand.length, 1))
  const oppOrigin = Math.max(8, (boardW - (oppGap * Math.max(oppHand.length - 1, 0) + width)) / 2)
  const selfOrigin = Math.max(8, (boardW - (selfGap * Math.max(selfHand.length - 1, 0) + width)) / 2)

  row(oppHand, oppOrigin, 8, oppGap, 'hand-opponent', false, 20).forEach(place)
  row(selfHand, selfOrigin, playBottom - height - 8, selfGap, 'hand-self', true, 40).forEach(place)

  const field = input.state.field
  const cols = boardW < 520 ? 4 : 6
  const fieldGapX = Math.min(width + 6, (boardW - width - 16) / Math.max(cols, 1))
  const fieldWidth = Math.min(cols, Math.max(field.length, 1)) * fieldGapX
  const logClear = boardW >= 640 ? 320 : 8
  const centeredFieldX = Math.max(8, (boardW - fieldWidth) / 2)
  const fieldOriginX = Math.max(
    centeredFieldX,
    Math.min(logClear, Math.max(8, boardW - fieldWidth - width - 16)),
  )
  const fieldRows = Math.max(1, Math.ceil(Math.max(field.length, 1) / cols))
  const selfHandY = playBottom - height - 8
  let fieldGapY = height * 0.62
  let fieldOriginY = Math.max(height + 12, boardH * 0.32)
  const maxFieldBottom = selfHandY - 8
  if (fieldOriginY + (fieldRows - 1) * fieldGapY + height > maxFieldBottom) {
    if (fieldRows > 1) {
      fieldGapY = Math.max(
        height * 0.35,
        (maxFieldBottom - fieldOriginY - height) / (fieldRows - 1),
      )
    }
    if (fieldOriginY + (fieldRows - 1) * fieldGapY + height > maxFieldBottom) {
      fieldOriginY = Math.max(8, maxFieldBottom - (fieldRows - 1) * fieldGapY - height)
    }
  }
  // Keep the pile left of the field when that clears the event log; otherwise use the right side.
  const deckLeft = fieldOriginX - width - 12
  const deckRight = fieldOriginX + fieldWidth + 8
  const deckX =
    deckLeft >= logClear
      ? clamp(deckLeft, 8, boardW - width)
      : deckRight + width <= boardW - 8
        ? clamp(deckRight, 8, boardW - width)
        : clamp(deckLeft, 8, boardW - width)
  field.forEach((card, index) => {
    const col = index % cols
    const rowIndex = Math.floor(index / cols)
    place({
      card,
      zone: 'field',
      x: fieldOriginX + col * fieldGapX,
      y: fieldOriginY + rowIndex * fieldGapY,
      z: 10 + index,
      faceUp: true,
    })
  })

  const revealed = new Set<CardName>(input.state.staged)
  if (input.state.selected) revealed.add(input.state.selected)
  const loose = [...revealed]
  loose.forEach((card, index) => {
    if (poses.has(card)) return
    place({
      card,
      zone: 'field',
      x: fieldOriginX + index * (width + 8),
      y: Math.max(8, fieldOriginY - height * 0.35),
      z: 30 + index,
      faceUp: true,
    })
  })

  input.state.deck.forEach((card, index) => {
    if (revealed.has(card) || poses.has(card)) return
    place({
      card,
      zone: 'deck',
      x: deckX,
      y: fieldOriginY + Math.min(index, 6) * 0.6,
      z: 5 + index,
      faceUp: false,
    })
  })

  const placeCollection = (player: PlayerKey, zone: TableZone, top: number, right: boolean) => {
    const grouped = sortByType([...input.state.collections[player]])
    const piles: CardName[][] = [grouped.brights, grouped.animals, grouped.ribbons, grouped.plains]
    piles.forEach((pile, pileIndex) => {
      pile.forEach((card, index) => {
        place({
          card,
          zone,
          x: right
            ? boardW - (4 - pileIndex) * (width * 0.55 + 8) + index * 3
            : 12 + pileIndex * (width * 0.7 + 10) + index * 3,
          y: top + index * 2,
          z: 2 + pileIndex * 10 + index,
          faceUp: true,
        })
      })
    })
  }

  placeCollection(opponent, 'collection-opponent', height + 18, false)
  placeCollection(input.self, 'collection-self', playBottom - height * 2 - 16, true)

  for (const card of DECK) {
    if (!poses.has(card)) {
      place({
        card,
        zone: 'deck',
        x: deckX,
        y: fieldOriginY,
        z: 1,
        faceUp: false,
      })
    }
  }

  return DECK.map((card) => poses.get(card)!)
}

/**
 * Human-readable label for a card name.
 *
 * @param card - Deck card identifier
 * @returns Spaced card name, or the raw identifier when the card is unknown
 * @throws Never.
 */
export function cardLabel(card: CardName) {
  const info = CARDS[card]
  return info ? `${card.replace(/-/g, ' ')}` : card
}
