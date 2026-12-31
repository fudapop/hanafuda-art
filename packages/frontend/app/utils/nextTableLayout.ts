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

function cardWidth(cardHeight: number) {
  return cardHeight * (2 / 3)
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
 */
export function layoutTableCards(input: TableLayoutInput): CardPose[] {
  const opponent: PlayerKey = input.self === 'p1' ? 'p2' : 'p1'
  const height = Math.max(input.cardHeight, 36)
  const width = cardWidth(height)
  const boardW = Math.max(input.width, width * 6)
  const boardH = Math.max(input.height, height * 4)
  const bottomInset = 88
  const playBottom = boardH - bottomInset
  const poses = new Map<CardName, CardPose>()

  const place = (pose: CardPose) => {
    poses.set(pose.card, pose)
  }

  const oppHand = input.state.hands[opponent]
  const selfHand = input.state.hands[input.self]
  const oppGap = Math.min(width * 0.55, (boardW - width) / Math.max(oppHand.length, 1))
  const selfGap = Math.min(width * 0.72, (boardW - width) / Math.max(selfHand.length, 1))
  const oppOrigin = Math.max(8, (boardW - (oppGap * Math.max(oppHand.length - 1, 0) + width)) / 2)
  const selfOrigin = Math.max(8, (boardW - (selfGap * Math.max(selfHand.length - 1, 0) + width)) / 2)

  row(oppHand, oppOrigin, 8, oppGap, 'hand-opponent', false, 20).forEach(place)
  row(selfHand, selfOrigin, playBottom - height - 8, selfGap, 'hand-self', true, 40).forEach(place)

  const field = input.state.field
  const cols = boardW < 520 ? 4 : 6
  const fieldGapX = width + 6
  const fieldGapY = height * 0.62
  const fieldWidth = Math.min(cols, Math.max(field.length, 1)) * fieldGapX
  const fieldOriginX = Math.max(width + 16, (boardW - fieldWidth) / 2)
  const fieldOriginY = Math.max(height + 16, boardH * 0.34)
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

  const loose = [...input.state.staged]
  if (input.state.selected && !loose.includes(input.state.selected)) loose.push(input.state.selected)
  loose.forEach((card, index) => {
    if (poses.has(card)) return
    place({
      card,
      zone: 'field',
      x: Math.min(boardW - width - 8, fieldOriginX + field.length * 8 + index * (width + 8)),
      y: Math.max(8, fieldOriginY - height * 0.35),
      z: 30 + index,
      faceUp: true,
    })
  })

  input.state.deck.forEach((card, index) => {
    place({
      card,
      zone: 'deck',
      x: 10,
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
            ? Math.max(12, boardW - (4 - pileIndex) * (width * 0.55 + 8) + index * 3)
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
        x: 10,
        y: fieldOriginY,
        z: 1,
        faceUp: false,
      })
    }
  }

  return DECK.map((card) => poses.get(card)!)
}

export function cardLabel(card: CardName) {
  const info = CARDS[card]
  return info ? `${card.replace(/-/g, ' ')}` : card
}
