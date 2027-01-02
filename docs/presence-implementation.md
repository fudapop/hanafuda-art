# Presence implementation

Real-time presence for multiplayer games uses Firebase Realtime Database. Game state stays in Firestore.

## Data

Path: `/presence/{uid}`

```typescript
type PresenceState = {
  uid: string
  state: 'online' | 'offline' | 'playing' | 'unknown'
  lastSeen: Date | null
  currentGameId: string | null
  message?: string | null
}
```

`message` is an optional leave or forfeit note, capped at 200 characters by `setMessage()`.

## `usePresence`

File: `app/composables/usePresence.ts`

| API | Role |
| --- | --- |
| `initializePresence(gameId)` | Watch `.info/connected`, register `onDisconnect` first, then write `online` |
| `subscribeToOpponentPresence(opponentUid)` | Listen to the opponent row |
| `setMyStatus('online' \| 'playing')` | Turn-based status; no-ops unless a session is active |
| `setMessage(message)` | Write or clear the optional message |
| `cleanup()` | Write `offline` only if this session was active |
| `opponentPresence` | Shared `useState('opponent-presence')` |
| `isOpponentOnline` / `isOpponentPlaying` / `isOpponentDisconnected` | Derived flags |
| `formatLastSeen` | Human-readable last seen |

A keepalive listener on `.info/connected` reduces Android idle disconnects.

## Who writes presence

Only an initialized multiplayer session writes RTDB (`presenceActive`). `createGame` and `joinGame` in `useMultiplayerMatch.ts` call `initializePresence`. `rejoinGame` in `useMultiplayerOrchestrator.ts` initializes presence again and resubscribes to the opponent.

Status, message, and offline writes check `presenceActive`. Leaving a single-player game can call `cleanup()` from `pages/index.vue` `onBeforeUnmount`, but that path does not create a stray presence row because presence was never initialized. That is the #124 behavior: only active multiplayer sessions write presence.

The opponent subscription used during a match lives in `useMultiplayerOrchestrator.ts` (`initGame` and `rejoinGame`), not in `pages/index.vue`.

## UI

`OpponentStatusBadge.vue` shows online / playing / offline. `index.vue` watches `isOpponentDisconnected`. A leave message shows `OpponentDisconnectedModal` immediately; a silent drop waits 30 seconds. See [multiplayer-implementation.md](./multiplayer-implementation.md).

`GameLayout.vue` calls `setMessage` when leaving or forfeiting a multiplayer match.

## Configuration

`nuxt.config.ts` sets `databaseURL` to `https://new-hanafuda-default-rtdb.firebaseio.com`. This repository does not contain RTDB security rules files.

## Related files

- `app/composables/usePresence.ts`
- `app/composables/useMultiplayerOrchestrator.ts`
- `app/composables/useMultiplayerMatch.ts`
- `app/components/multiplayer/OpponentStatusBadge.vue`
- `app/pages/index.vue`
- `types/profile.ts`
