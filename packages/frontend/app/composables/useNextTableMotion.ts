/**
 * @fileoverview Shared animation gate for the next table.
 *
 * The table marks itself busy while a rules move is animating. Turn pacing and
 * decision buttons wait for that gate so a tap or a koi-koi call cannot land
 * in the middle of a move.
 *
 * @example
 * ```typescript
 * const { busy, waitForIdle } = useNextTableMotion()
 * await waitForIdle()
 * ```
 */

const idleWaiters: Array<() => void> = []

export const useNextTableMotion = () => {
  const busy = useState('next-table-motion-busy', () => false)
  const pendingDecision = useState<'stop' | 'koi-koi' | null>(
    'next-table-pending-decision',
    () => null,
  )

  const setBusy = (value: boolean) => {
    busy.value = value
    if (!value) {
      while (idleWaiters.length) idleWaiters.shift()?.()
    }
  }

  const waitForIdle = async () => {
    await nextTick()
    if (!busy.value) {
      await nextTick()
      if (!busy.value) return
    }
    await new Promise<void>((resolve) => {
      idleWaiters.push(resolve)
    })
  }

  return {
    busy,
    pendingDecision,
    setBusy,
    waitForIdle,
  }
}
