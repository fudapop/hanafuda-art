import { storeToRefs } from 'pinia'
import { useCardStore } from '~~/stores/cardStore'
import { useConfigStore } from '~~/stores/configStore'
import { useGameDataStore } from '~~/stores/gameDataStore'
import { useRulesStore } from '~~/stores/rulesStore'
import { type CardName, CARDS, matchByMonth } from '~/utils/cards'
import { getProgress, viewingYaku, type YakuProgress } from '~/utils/yaku'

export const useCardHandler = () => {
  const cs = useCardStore()
  const ds = useGameDataStore()
  const config = useConfigStore()
  const { field, staged } = storeToRefs(cs)
  const isMultiplayerGame = useState('is-multiplayer-game', () => false)

  const usesRulesEngine = () => !isMultiplayerGame.value

  const applyRules = (action: Parameters<ReturnType<typeof useRulesStore>['apply']>[0]) => {
    if (!usesRulesEngine()) return null
    return useRulesStore().apply(action)
  }

  const useSelectedCard = (): Ref<CardName | null> => useState('selected', () => null)
  const useMatchedCards = () =>
    computed(() => {
      if (!selectedCard.value) return []
      return matchByMonth(
        // Exclude cards already staged for collection
        [...field.value].filter((card) => !staged.value.has(card)),
        selectedCard.value,
      )
    })

  const matchExists = (card?: CardName) => {
    if (!card) return !!matchedCards.value?.length
    return matchByMonth(
      [...field.value].filter((card) => !staged.value.has(card)),
      card,
    )
  }

  const getMatches = (card: CardName) => {
    return matchByMonth(
      [...field.value].filter((card) => !staged.value.has(card)),
      card,
    )
  }

  const rateProgress = (progress: YakuProgress[], restCards: CardName[]): number => {
    const filteredList = progress.filter((p) => !viewingYaku.has(p.yaku.name))
    switch (config.allowViewingsYaku) {
      case 'none':
        progress = filteredList
      // fall through
      case 'limited':
        if (filteredList.length) {
          // NOP -- is it okay to only start trying when the prerequisit is fulfilled?
        } else {
          progress = filteredList
        }
      // fall through
      case 'allow':
        // Viewing yaku stay in the rating.
        break
    }

    let score = 0
    for (const { yaku, collectedCards, gotPoints } of progress) {
      if (gotPoints) {
        score += gotPoints
      } else {
        // const rarity = yaku.cards.length / 48;
        const got = collectedCards.length / yaku.numRequired // [O, 1)  -- It's never 1 because then the Yaku check succeeds.

        const couldGet =
          yaku.find(new Set([...collectedCards, ...restCards])).length / yaku.numRequired // [O,1] -- Rarely >1 but let's pretend it's not.

        const gotCouldGet = got * couldGet // [O, 1)
        const payoff = yaku.points
        score += gotCouldGet * payoff // [O, payoff)
      }
    }
    return score
  }

  const rateDiscard = (card: CardName, restCards: CardName[]): number => {
    const theCard = CARDS[card]
    let discardPenality: number = 0
    switch (theCard?.type) {
      case 'bright':
        discardPenality = -20
        break
      case 'animal':
        discardPenality = -10
        break
      case 'ribbon':
        discardPenality = -5
        break
      case 'plain':
        discardPenality = -1
        break
    } // [-20, -1]
    const discardScore: number = matchByMonth(restCards, card).length / 3 // [0,1)
    return discardPenality + discardScore // [-20, 0)
  }

  const selectedCard = useSelectedCard()
  const matchedCards = useMatchedCards()

  const handleCardSelect = (card: CardName) => {
    // Player selecting a card from hand
    if (!selectedCard.value) {
      selectCardFromHand(card)
      return
    }
    // Player is selecting a match from the field. A discard lock must not
    // block this: the drawn card can require a field choice while the lock
    // is still held.
    if (matchedCards.value.includes(card)) {
      // Player selected a valid match
      matchSelection(card, selectedCard.value)
    } else {
      // Player is changing original selection
      selectCardFromHand(card)
    }
  }

  const handlePlayerDiscard = async () => {
    if (!selectedCard.value) return
    // Reject hand taps until the next select phase. draw() assigns the
    // revealed card and must not overwrite a tap made in this window.
    ds.lockInput()
    applyRules({ type: 'play', card: selectedCard.value })
    cs.discard(selectedCard.value, ds.getCurrent.player)
    ds.logPlayerAction(ds.getCurrent.player, 'discard', [selectedCard.value])
    selectedCard.value = null
  }

  const selectCardFromHand = (card: CardName) => {
    if (ds.inputLocked) return
    const currentPlayer = ds.getCurrent.player
    // Only allow selecting cards that are actually in the current player's hand
    if (!cs.hand[currentPlayer].has(card)) return
    selectedCard.value = card
    // console.debug(currentPlayer.toUpperCase(), '>>> Selected', card.toUpperCase())
  }

  const matchSelection = (card: CardName, selected: CardName) => {
    if (!matchedCards.value.includes(card)) {
      // This should not be possible
      const errMsg = 'An unexpected error occurred during match selection.'
      console.error(errMsg, {
        selected: selectedCard.value,
        matched: matchedCards.value,
      })
      throw Error(errMsg)
    }
    // Player selected a valid match
    // console.debug('\tMatching:', matchedCards.value.join(', ').toUpperCase())
    if (matchedCards.value.length === 3) {
      // Collect the entire suit
      handleMatched([selected, ...matchedCards.value])
    } else {
      // Player selects one match
      handleMatched([selected, card])
    }
  }

  const applyMatchAction = (matches: CardName[]) => {
    if (!usesRulesEngine()) return
    const rules = useRulesStore()
    const current = rules.ensureState()
    const played = matches[0]
    const chosen = matches.length === 3 ? undefined : matches[1]
    if (!played) return

    if (current.phase === 'match-hand' || current.phase === 'match-draw') {
      applyRules({ type: 'match', card: matches[1]! })
      rules.releaseDraw()
      return
    }
    if (current.phase === 'draw' || ds.checkCurrentPhase('draw')) {
      if (!rules.drawHeld) rules.applyDraw(played)
      const afterDraw = rules.state
      if (afterDraw?.phase === 'match-draw' && matches[1]) {
        applyRules({ type: 'match', card: matches[1] })
      }
      rules.releaseDraw()
      return
    }
    applyRules({
      type: 'play',
      card: played,
      match:
        current.phase === 'select' && matchByMonth(current.field, played).length === 2
          ? chosen
          : undefined,
    })
  }

  // Convention: matches[0] is always the hand card, followed by field card(s).
  // useOpponentReplay relies on this ordering to display the correct card during replay.
  const handleMatched = (matches: CardName[]) => {
    applyMatchAction(matches)
    ds.logPlayerAction(ds.getCurrent.player, 'match', matches)
    cs.stageForCollection(matches)
    // Collect all matched card at the end of the turn;
    if (ds.checkCurrentPhase('draw')) {
      cs.collectCards(ds.getCurrent.player)
    }
    resetSelection()
    ds.nextPhase()
  }

  const resetSelection = () => {
    selectedCard.value = null
  }

  const useActions = () => ({
    select() {
      console.assert(
        ds.checkCurrentPhase('select'),
        `Phase check failed. Expected: 'select'; Received: '${ds.getCurrent.phase}'`,
      )
      const cardsInHand = [...cs.hand[ds.getCurrent.player]] // TODO put shuffle back?
      const handScores: number[] = Array(cardsInHand.length).fill(0)

      const collection = [...cs.collection[ds.getCurrent.player]]
      const opponentCollection = new Set([...cs.collection[ds.getCurrent.inactivePlayer]])

      cardsInHand.forEach((card, i) => {
        const restCards = cardsInHand.toSpliced(i, 1)
        const matches = getMatches(card)
        switch (matches.length) {
          case 0:
            handScores[i] = rateDiscard(card, restCards)
            return
          case 1:
          case 3: {
            const p = getProgress(new Set([card, ...matches, ...collection]), opponentCollection)
            handScores[i] = rateProgress(p, restCards)
            return
          }
          case 2: {
            const p0 = getProgress(
              new Set([card, matches[0], ...collection].filter((c) => !!c)),
              opponentCollection,
            )
            const p1 = getProgress(
              new Set([card, matches[1], ...collection].filter((c) => !!c)),
              opponentCollection,
            )
            handScores[i] = Math.max(rateProgress(p0, restCards), rateProgress(p1, restCards))
            return
          }
        }
      })

      const maxScoreIndex = handScores.reduce(
        (iMax, x, i, arr) => (!Number.isNaN(Number(arr[iMax])) && x > Number(arr[iMax]) ? i : iMax),
        0,
      )
      selectedCard.value = cardsInHand[maxScoreIndex]!
    },

    matchOrDiscard() {
      const [selected, matches] = [selectedCard.value, matchedCards.value]
      if (!selected) return

      if (usesRulesEngine()) {
        const rules = useRulesStore()
        if (ds.checkCurrentPhase('draw') && !rules.drawHeld) {
          rules.applyDraw(selected)
        }
        const phase = rules.state?.phase
        if (phase === 'match-hand' || phase === 'match-draw') {
          const chosen =
            matches.length === 2
              ? (() => {
                  const cardsInHand = [...cs.hand[ds.getCurrent.player]]
                  const collection = [...cs.collection[ds.getCurrent.player]]
                  const opponentCollection = new Set([...cs.collection[ds.getCurrent.inactivePlayer]])
                  const p0 = getProgress(
                    new Set([selected, matches[0], ...collection].filter((c) => !!c)),
                    opponentCollection,
                  )
                  const p1 = getProgress(
                    new Set([selected, matches[1], ...collection].filter((c) => !!c)),
                    opponentCollection,
                  )
                  return rateProgress(p0, cardsInHand) > rateProgress(p1, cardsInHand)
                    ? matches[0]!
                    : matches[1]!
                })()
              : matches[0]
          if (chosen) applyRules({ type: 'match', card: chosen })
        } else if (ds.checkCurrentPhase('select')) {
          const match = matches.length === 2 ? undefined : matches[0]
          if (matches.length === 2) {
            const cardsInHand = [...cs.hand[ds.getCurrent.player]]
            const collection = [...cs.collection[ds.getCurrent.player]]
            const opponentCollection = new Set([...cs.collection[ds.getCurrent.inactivePlayer]])
            const p0 = getProgress(
              new Set([selected, matches[0], ...collection].filter((c) => !!c)),
              opponentCollection,
            )
            const p1 = getProgress(
              new Set([selected, matches[1], ...collection].filter((c) => !!c)),
              opponentCollection,
            )
            const best = rateProgress(p0, cardsInHand) > rateProgress(p1, cardsInHand) ? 0 : 1
            applyRules({ type: 'play', card: selected, match: matches[best] })
          } else {
            applyRules({ type: 'play', card: selected, match })
          }
        }
        rules.releaseDraw()
      }

      switch (matches.length) {
        case 0:
          cs.discard(selected, ds.getCurrent.player)
          ds.logPlayerAction(ds.getCurrent.player, 'discard', [selected])
          break
        case 1:
        case 3:
          cs.stageForCollection([...matches, selected])
          // Hand card first, then field card(s) — see handleMatched convention
          ds.logPlayerAction(ds.getCurrent.player, 'match', [selected, ...matches])
          break
        case 2: {
          const cardsInHand = [...cs.hand[ds.getCurrent.player]]
          const collection = [...cs.collection[ds.getCurrent.player]]
          const opponentCollection = new Set([...cs.collection[ds.getCurrent.inactivePlayer]])
          const p0 = getProgress(
            new Set([selected, matches[0], ...collection].filter((c) => !!c)),
            opponentCollection,
          )
          const p1 = getProgress(
            new Set([selected, matches[1], ...collection].filter((c) => !!c)),
            opponentCollection,
          )
          const best = rateProgress(p0, cardsInHand) > rateProgress(p1, cardsInHand) ? 0 : 1
          cs.stageForCollection([matches[best]!, selected])
          // Hand card first, then field card — see handleMatched convention
          ds.logPlayerAction(ds.getCurrent.player, 'match', [selected, matches[best]!])
          break
        }
      }
      selectedCard.value = null
      ds.nextPhase()
    },

    draw() {
      if (ds.roundOver) return
      console.assert(
        ds.checkCurrentPhase('draw'),
        `Phase check failed. Expected: 'draw'; Received: '${ds.getCurrent.phase}'`,
      )
      const revealed = cs.revealCard()
      if (!revealed) {
        // The deck is empty. End the round instead of throwing.
        if (usesRulesEngine()) useRulesStore().applyDraw(null)
        ds.endExhaustedRound()
        return
      }
      if (usesRulesEngine()) useRulesStore().applyDraw(revealed)
      selectedCard.value = revealed
      ds.logPlayerAction(ds.getCurrent.player, 'draw', [selectedCard.value])
    },

    collect() {
      console.assert(
        ds.checkCurrentPhase('collect'),
        `Phase check failed. Expected: 'collect'; Received: '${ds.getCurrent.phase}'`,
      )
      if (cs.staged.size) cs.collectCards(ds.getCurrent.player)
      if (usesRulesEngine()) useRulesStore().syncFromStores()
    },
  })

  return readonly({
    useSelectedCard,
    useMatchedCards,
    handleCardSelect,
    handlePlayerDiscard,
    selectCardFromHand,
    matchExists,
    useActions,
  })
}
