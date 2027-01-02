# Multiplayer implementation

Real-time multiplayer for Koi-Koi. Both clients share one Firestore document. Presence uses Realtime Database. This is live play, not an async mailbox.

## Architecture

- **Firestore** `multiplayer_games/{gameId}` — shared game state. Clients subscribe with `onSnapshot` (`subscribeToGame` in `useMultiplayerMatch.ts`).
- **RTDB** `presence/{uid}` — online / playing / offline, plus an optional leave message. See [presence-implementation.md](./presence-implementation.md).

```
Player A  --pushSnapshot-->  multiplayer_games/{id}  --onSnapshot-->  Player B
    |                                                              |
    +---- RTDB presence/{uid} (onDisconnect marks offline) --------+
```

## Files

| File | Role |
| --- | --- |
| `app/composables/useMultiplayerOrchestrator.ts` | Snapshot push, init handshake, rejoin, subscriptions |
| `app/composables/useMultiplayerMatch.ts` | Invite codes, create/join/cancel, Firestore CRUD |
| `app/composables/usePresence.ts` | RTDB presence |
| `app/composables/useStoreManager.ts` | Serialize, IndexedDB, Firestore persistence |
| `app/composables/useLocalPlayerPerspective.ts` | Maps the signed-in user to `p1` or `p2` |
| `app/composables/useOpponentReplay.ts` | Step-by-step replay of the opponent's turn |
| `app/components/modal/NewMatchModal.vue` | Create or join |
| `app/components/modal/OpponentDisconnectedModal.vue` | End Game after a disconnect |
| `app/components/StartScreen.vue` | New Match, Resume Match |
| `app/pages/index.vue` | Turn handoff, round acks, disconnect, final close |
| `types/profile.ts` | `MultiplayerGame`, `GameStatus`, `PresenceState` |

## Collections and status

| Collection | Doc ID | Purpose |
| --- | --- | --- |
| `multiplayer_games` | `{gameId}` | Shared match, including host `matchRules` |
| `invite_codes` | `{code}` | 6-character invite, 24h expiry |
| `game_saves` | `{uid}_{saveKey}` | Single-player cloud backup |
| `users` | `u_{uid}` | Private profiles |
| `leaderboard` | `{uid}` | Public ranking rows (client read-only) |

`GameStatus` is `waiting | active | completed | abandoned | cancelled`.

- Host cancel while waiting sets `abandoned` and deletes the invite (`cancelGame`).
- Opponent disconnect **End Game** calls `cancelMultiplayerGame()`, sets `cancelled`, records no stats, and returns to the start screen.
- A player forfeit from `GameLayout.vue` calls `forfeitMultiplayerGame()`, sets `abandoned`, and records a loss for the forfeiting player.

## Invite codes

Codes are 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, displayed as `XXX-XXX`. Lookup strips dashes and spaces and uppercases.

1. Host creates a waiting game and invite.
2. Joiner validates format, expiry, unused flag, waiting status, and empty `p2`. Waiting games are readable so the joiner can preview `matchRules`.
3. Join writes `p2`, picks `activePlayer` at random, sets `status: 'active'`.
4. Host cancel while waiting sets `abandoned`.

## Serialization

`SerializedGameState` is the wire format. Multiplayer snapshots set `rulesOnly` so personal UI preferences stay local. Card data uses a random 12-byte IV and a PBKDF2 key from `gameId` plus the config salt. See [game-saves-architecture.md](./game-saves-architecture.md).

`syncMultiplayerGame` ignores a remote snapshot that has no `START ROUND` event, so a waiting-lobby document cannot wipe a dealt board.

## Orchestrator

`useMultiplayerOrchestrator` is called from `pages/index.vue`.

**`initGame`**

- Starter: reset stores, `startRound()`, push the initial snapshot.
- Non-starter: poll `syncMultiplayerGame` up to 3 times.
- Both: `subscribeToGame` and `subscribeToOpponentPresence`. Presence itself is initialized in `createGame` / `joinGame`.

**`rejoinGame`**

Used when StartScreen sets `resume-save.mode = 'multiplayer'` and `index.vue` sees `isResuming`. It checks the current user is a participant, sets perspective, syncs Firestore, resubscribes to the game document, calls `initializePresence`, and resubscribes to opponent presence.

**`pushSnapshot`** writes through `saveMultiplayerGame` on turn change, round end, new round, instant win, round ack, and final close. It skips uninitialized boards and replay.

## Turn handoff

The local loop matches single-player. When `activePlayer` changes, the active client pushes a snapshot. The waiting client receives `onSnapshot` and either replays the opponent turn or calls `syncMultiplayerGame`.

## Round transition

Both players must acknowledge the round. `handleNext` in `pages/index.vue` sets this player's `roundAcks` bit and pushes. The next round starts only when `roundAcks.p1` and `roundAcks.p2` are both true. Firestore rules allow a player to set only their own ack bit, and allow a participant to advance the deal only after both bits are true.

## Disconnect

`isOpponentDisconnected` is `opponentPresence.state === 'offline'`.

- If the opponent left with a presence `message`, `OpponentDisconnectedModal` shows immediately.
- Otherwise a 30-second grace period runs. Reconnect hides the modal.

The modal's only action is **End Game**. That calls `cancelMultiplayerGame()`, sets `cancelled`, records no results, and returns to the start screen.

Forfeit is a separate path: `GameLayout.vue` `handleMultiplayerForfeit` calls `forfeitMultiplayerGame()`.

## Game end

When the match ends, both clients open the final results modal. Closing it (`handleClose`) pushes `final-close`, cleans up the local multiplayer save, and navigates to `/results` when a results snapshot exists. Otherwise it returns to the start screen.

## Lifecycle

```
Lobby: New Match → create or join with invite code
Init: starter deals and pushes; other player syncs; both subscribe
Play: active player acts → snapshot → opponent onSnapshot / replay
Round: both players ack → next deal
End: final results → /results when a snapshot exists
Disconnect: End Game → cancelled, no results
Forfeit: GameLayout → abandoned, loss recorded
Rejoin: StartScreen metadata → rejoinGame()
```
