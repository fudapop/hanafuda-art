/**
 * @fileoverview Presence Tracking Composable using Firebase Realtime Database
 *
 * Provides real-time presence tracking for multiplayer games using RTDB's
 * onDisconnect() feature for reliable disconnect detection. This approach
 * automatically detects client crashes and network failures.
 */

import {
  getDatabase,
  onDisconnect,
  onValue,
  ref as dbRef,
  serverTimestamp,
  set,
  type Database,
  type Unsubscribe,
  update,
} from 'firebase/database'
import type { PresenceState } from '~~/types/profile'

export type PresenceComposable = {
  /**
   * Initialize presence tracking for the current user
   * Sets up connection monitoring and onDisconnect handlers
   */
  initializePresence: (gameId: string) => Promise<void>

  /**
   * Subscribe to opponent's presence updates
   * Returns unsubscribe function
   */
  subscribeToOpponentPresence: (opponentUid: string) => Unsubscribe | null

  /**
   * Update current user's status (online/playing)
   * Use 'playing' when it's the user's turn
   */
  setMyStatus: (status: 'online' | 'playing') => Promise<void>

  /**
   * Set a message that will be displayed to the opponent
   * Used when leaving a multiplayer game
   */
  setMessage: (message: string | null) => Promise<void>

  /**
   * Cleanup presence tracking
   * Marks user offline and unsubscribes from all listeners
   */
  cleanup: () => Promise<void>

  /**
   * Opponent's current presence state
   */
  opponentPresence: Readonly<Ref<PresenceState>>

  /**
   * Computed: Is opponent currently online?
   */
  isOpponentOnline: Readonly<Ref<boolean>>

  /**
   * Computed: Is opponent currently playing (taking their turn)?
   */
  isOpponentPlaying: Readonly<Ref<boolean>>

  /**
   * Computed: Is opponent disconnected (offline state)?
   */
  isOpponentDisconnected: Readonly<Ref<boolean>>

  /**
   * Format last seen timestamp as human-readable string
   */
  formatLastSeen: (lastSeen: Date) => string

  /**
   * Get duration in milliseconds since opponent went offline
   * Returns 0 if opponent is online or lastSeen is unavailable
   */
  getOfflineDuration: () => number

  /**
   * Format offline duration as human-readable string
   * Returns null if opponent is online
   */
  formatOfflineDuration: () => string | null
}

// Session state is module-scoped so initialize, status updates, and cleanup
// share one presence session even when callers use separate composable instances.
let rtdb: Database | null = null
let currentGameId: string | null = null
let presenceActive = false
let sessionGeneration = 0
let pendingCleanup: Promise<void> | null = null
let connectedUnsubscribe: Unsubscribe | null = null
let opponentUnsubscribe: Unsubscribe | null = null
let keepaliveUnsubscribe: Unsubscribe | null = null

const stopPresenceListeners = () => {
  connectedUnsubscribe?.()
  opponentUnsubscribe?.()
  keepaliveUnsubscribe?.()
  connectedUnsubscribe = null
  opponentUnsubscribe = null
  keepaliveUnsubscribe = null
}

export const usePresence = (): PresenceComposable => {
  const { current: currentProfile } = useProfile()

  // Use global state for presence (shared across all components)
  const opponentPresence = useState<PresenceState>('opponent-presence', () => ({
    uid: '',
    state: 'unknown',
    lastSeen: null,
    currentGameId: null,
  }))

  const isOpponentOnline = computed(() => opponentPresence.value.state === 'online')
  const isOpponentPlaying = computed(() => opponentPresence.value.state === 'playing')
  const isOpponentDisconnected = computed(() => opponentPresence.value.state === 'offline')

  /**
   * Get duration in milliseconds since opponent went offline
   * Returns 0 if opponent is online or lastSeen is unavailable
   */
  const getOfflineDuration = (): number => {
    const presence = opponentPresence.value
    if (presence.state !== 'offline' || !presence.lastSeen) {
      return 0
    }
    return Date.now() - presence.lastSeen.getTime()
  }

  /**
   * Format offline duration as human-readable string
   * Returns null if opponent is online
   */
  const formatOfflineDuration = (): string | null => {
    const presence = opponentPresence.value
    if (presence.state !== 'offline') {
      return null
    }

    const durationMs = getOfflineDuration()
    if (durationMs === 0) return 'just now'

    const seconds = Math.floor(durationMs / 1000)
    const minutes = Math.floor(seconds / 60)
    const hours = Math.floor(minutes / 60)

    if (seconds < 60) return `${seconds}s`
    if (minutes < 60) return `${minutes}m ${seconds % 60}s`
    return `${hours}h ${minutes % 60}m`
  }

  /**
   * Initialize RTDB instance (lazy)
   */
  const initRTDB = (): Database => {
    if (!rtdb) {
      rtdb = getDatabase()
    }
    return rtdb
  }

  /**
   * Initialize presence tracking for current user
   */
  const initializePresence = async (gameId: string): Promise<void> => {
    const uid = currentProfile.value?.uid
    if (!uid) {
      return
    }

    // Finish any in-flight cleanup before publishing a replacement session.
    if (pendingCleanup) {
      await pendingCleanup
    }

    // Replace any previous session listeners without writing a stray offline row.
    stopPresenceListeners()
    sessionGeneration += 1
    presenceActive = true
    currentGameId = gameId
    const db = initRTDB()
    const userStatusRef = dbRef(db, `presence/${uid}`)
    const connectedRef = dbRef(db, '.info/connected')

    // Monitor connection status
    connectedUnsubscribe = onValue(connectedRef, (snapshot) => {
      if (snapshot.val() === true) {

        // CRITICAL: Set onDisconnect FIRST (server acknowledges immediately)
        // This ensures the offline handler is registered before we go online
        onDisconnect(userStatusRef)
          .update({
            state: 'offline',
            lastSeen: serverTimestamp(),
            currentGameId: null,
          })
          .then(() => {
          })
          .catch((error) => {
            console.error('[Presence] Failed to set onDisconnect handler:', error)
          })

        // Then mark as online
        set(userStatusRef, {
          state: 'online',
          lastSeen: serverTimestamp(),
          currentGameId: gameId,
        }).catch((error) => {
          console.error('[Presence] Failed to set online status:', error)
        })
      }
    })

    // Keepalive for Android - prevents 60s disconnect
    // This empty listener keeps the connection active
    const keepaliveRef = dbRef(db, '.info/connected')
    keepaliveUnsubscribe = onValue(keepaliveRef, () => {
      // Intentionally empty - just keeps connection alive
    })

  }

  /**
   * Subscribe to opponent's presence updates
   */
  const subscribeToOpponentPresence = (opponentUid: string): Unsubscribe | null => {
    if (!opponentUid) {
      return null
    }

    const db = initRTDB()
    const opponentRef = dbRef(db, `presence/${opponentUid}`)

    opponentUnsubscribe = onValue(opponentRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val()

        // Convert RTDB timestamp (number) to Date
        const lastSeen = data.lastSeen ? new Date(data.lastSeen) : null

        opponentPresence.value = {
          uid: opponentUid,
          state: data.state || 'unknown',
          lastSeen: lastSeen,
          currentGameId: data.currentGameId || null,
          message: data.message || null,
        }

      } else {
        // No presence data for opponent yet
        opponentPresence.value = {
          uid: opponentUid,
          state: 'unknown',
          lastSeen: null,
          currentGameId: null,
          message: null,
        }

      }
    })

    return opponentUnsubscribe
  }

  /**
   * Update current user's status
   */
  const setMyStatus = async (status: 'online' | 'playing'): Promise<void> => {
    const uid = currentProfile.value?.uid
    if (!uid || !presenceActive) {
      return
    }

    const db = initRTDB()
    const userStatusRef = dbRef(db, `presence/${uid}`)

    try {
      await update(userStatusRef, {
        state: status,
        lastSeen: serverTimestamp(),
        currentGameId,
      })
    } catch (error) {
      console.error('[Presence] Failed to update status:', error)
    }
  }

  /**
   * Set a message that will be displayed to the opponent
   * Used when leaving a multiplayer game
   */
  const setMessage = async (message: string | null): Promise<void> => {
    const uid = currentProfile.value?.uid
    if (!uid || !presenceActive) {
      return
    }

    const db = initRTDB()
    const userStatusRef = dbRef(db, `presence/${uid}`)

    try {
      await update(userStatusRef, {
        message: message ? message.slice(0, 200) : null,
        lastSeen: serverTimestamp(),
      })
    } catch (error) {
      console.error('[Presence] Failed to set message:', error)
    }
  }

  /**
   * Format last seen timestamp as human-readable string
   */
  const formatLastSeen = (lastSeen: Date): string => {
    if (!lastSeen) return 'Never'

    const now = new Date()
    const diffMs = now.getTime() - lastSeen.getTime()
    const diffMinutes = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMinutes / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMinutes < 1) return 'Just now'
    if (diffMinutes === 1) return '1 minute ago'
    if (diffMinutes < 60) return `${diffMinutes} minutes ago`
    if (diffHours === 1) return '1 hour ago'
    if (diffHours < 24) return `${diffHours} hours ago`
    if (diffDays === 1) return '1 day ago'
    return `${diffDays} days ago`
  }

  /**
   * Cleanup presence tracking
   */
  const cleanup = async (): Promise<void> => {
    if (pendingCleanup) {
      await pendingCleanup
      return
    }

    const uid = currentProfile.value?.uid
    const shouldWriteOffline = presenceActive
    const cleanupGeneration = sessionGeneration
    presenceActive = false

    pendingCleanup = (async () => {
      // Only multiplayer sessions write presence. A signed-in player leaving a
      // single-player game must not create a stray RTDB row.
      const db = uid && shouldWriteOffline ? initRTDB() : null
      if (uid && db) {
        const userStatusRef = dbRef(db, `presence/${uid}`)
        try {
          await onDisconnect(userStatusRef).cancel()
          await update(userStatusRef, {
            state: 'offline',
            lastSeen: serverTimestamp(),
            currentGameId: null,
          })
        } catch (error) {
          console.error('[Presence] Failed to mark offline:', error)
        }
      }

      // A newer session may have started after this cleanup finished waiting.
      // Leave that session's listeners and game id alone.
      if (sessionGeneration !== cleanupGeneration) {
        return
      }

      stopPresenceListeners()

      currentGameId = null
      opponentPresence.value = {
        uid: '',
        state: 'unknown',
        lastSeen: null,
        currentGameId: null,
        message: null,
      }
    })()

    try {
      await pendingCleanup
    } finally {
      pendingCleanup = null
    }
  }

  return {
    initializePresence,
    subscribeToOpponentPresence,
    setMyStatus,
    setMessage,
    cleanup,
    opponentPresence: readonly(opponentPresence),
    isOpponentOnline: readonly(isOpponentOnline),
    isOpponentPlaying: readonly(isOpponentPlaying),
    isOpponentDisconnected: readonly(isOpponentDisconnected),
    formatLastSeen,
    getOfflineDuration,
    formatOfflineDuration,
  }
}
