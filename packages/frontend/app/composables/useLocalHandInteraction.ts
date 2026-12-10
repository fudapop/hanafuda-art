/**
 * @fileoverview Whether the local player's hand will accept a tap.
 *
 * The hand is interactive only on that player's select phase. Opponent turns,
 * the local draw and collect animations, replay, a finished round, and the
 * discard input lock all refuse taps. The board uses the same flag to dim
 * the hand, so a refused tap is visible.
 *
 * @example
 * ```typescript
 * const { canInteractLocalHand } = useLocalHandInteraction()
 * // Dim and ignore taps while this is false.
 * ```
 */
import { useGameDataStore } from '~~/stores/gameDataStore'

export const useLocalHandInteraction = () => {
  const ds = useGameDataStore()
  const { selfKey } = useLocalPlayerPerspective()
  const isReplaying = useState('opponent-replay-active', () => false)

  const canInteractLocalHand = computed(() => {
    if (isReplaying.value || ds.roundOver || ds.gameOver || ds.inputLocked) return false
    const current = ds.getCurrent
    return current.player === selfKey.value && current.phase === 'select'
  })

  return { canInteractLocalHand }
}
