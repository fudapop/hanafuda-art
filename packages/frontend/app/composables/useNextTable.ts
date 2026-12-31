/**
 * Developer switch for the motion table.
 *
 * The current board stays the default. Open `?table=next` to mount the stub
 * that later PRs will replace. `?table=classic` clears the flag. The choice
 * is kept in sessionStorage so a refresh during development does not drop it.
 *
 * @example
 * ```typescript
 * const { nextTableEnabled } = useNextTable()
 * ```
 */

const STORAGE_KEY = 'hanafuda-table'
const NEXT = 'next'
const CLASSIC = 'classic'

export const useNextTable = () => {
  const route = useRoute()
  const nextTableEnabled = useState('next-table-enabled', () => false)

  const readStored = () => {
    if (!import.meta.client) return false
    try {
      return sessionStorage.getItem(STORAGE_KEY) === NEXT
    } catch {
      return false
    }
  }

  const writeStored = (enabled: boolean) => {
    if (!import.meta.client) return
    try {
      if (enabled) sessionStorage.setItem(STORAGE_KEY, NEXT)
      else sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Private mode can block sessionStorage; the query flag still works.
    }
  }

  const syncFromRoute = () => {
    const flag = route.query.table
    const value = Array.isArray(flag) ? flag[0] : flag
    if (value === NEXT) {
      nextTableEnabled.value = true
      writeStored(true)
      return
    }
    if (value === CLASSIC) {
      nextTableEnabled.value = false
      writeStored(false)
      return
    }
    nextTableEnabled.value = readStored()
  }

  if (import.meta.client) {
    syncFromRoute()
  }

  watch(
    () => route.query.table,
    () => syncFromRoute(),
  )

  return { nextTableEnabled }
}
