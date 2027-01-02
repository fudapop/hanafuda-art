# Game saves persistence and syncing

The app keeps two save slots: one single-player slot and one multiplayer slot. Local storage is IndexedDB. Signed-in players also sync to Firestore.

## Save slots

| Slot | Key | Who can use it | Lifetime |
| --- | --- | --- | --- |
| Single-player | `hanafuda-save-single` | Guests and signed-in players | Deleted when the game is resumed (anti-scumming) |
| Multiplayer | `hanafuda-save-multiplayer` | Signed-in players only | Kept until the match completes, is cancelled, or is deleted |

Guests cannot save multiplayer games (`saveGameToStorage` in `app/composables/useStoreManager.ts`).

The old `hanafuda-current-save` key is migration-only.

## Storage layers

### IndexedDB (DexBee)

`app/composables/useDexBee.ts` opens database `newhanafuda`, schema version 5. The `gameSaves` table stores `{id, uid, saveKey, gameState, timestamp, gameId, mode, p1, p2, activePlayer}` and indexes `uid`, `timestamp`, and `mode`.

`GameSaveRecord` in `types/profile.ts` also carries optional `roundAcks`, `finalSeen`, and `terminalStatus` for multiplayer metadata.

### Firestore

1. **Personal saves** — collection `game_saves`, document id `${uid}_${saveKey}`. Adapter: `app/composables/adapters/useGameSavesSyncAdapter.ts` (`pull`, `push`, `remove`, `isAvailable`). Used for single-player cloud backup.
2. **Shared matches** — collection `multiplayer_games`, document id `${gameId}`. Adapter: `app/composables/adapters/useMultiplayerSyncAdapter.ts`. Firestore is the source of truth during a live match.

## Orchestration

`app/composables/useStoreManager.ts` serializes the four Pinia stores and talks to IndexedDB and the adapters.

Important operations:

- `saveGameToStorage(mode, ...)` / `loadGameFromStorage(key)` / `listSavedGames()` / `deleteSavedGame(key)`
- `quickSave()` — save the current single-player slot
- `quickLoad()` — migrate keys if needed, then load the most recent local save. It does **not** delete the save.
- `saveMultiplayerGame(...)` / `syncMultiplayerGame(gameId)` / `listMultiplayerGames()`
- `syncPush(uid)` / `syncPull(uid)` / `initializeSync()`

There is no `loadMultiplayerGame()`. Resume uses `loadGameFromStorage` for single-player and `rejoinGame` for multiplayer.

## Resume path

**Single-player.** `StartScreen.vue` `resumeSinglePlayerGame()` calls `loadGameFromStorage('hanafuda-save-single')`, sets `resume-save` with `mode: 'single'`, and emits `start-game`. `pages/index.vue` then calls `deleteSavedGame` for that key.

**Multiplayer.** `StartScreen.vue` `resumeMultiplayerGame()` copies `gameId`, `p1`, `p2`, and `activePlayer` from the local save into `multiplayer-game-meta`, sets `resume-save` with `mode: 'multiplayer'`, and emits `start-game`. It does not load the board itself. `pages/index.vue` then calls `rejoinMultiplayerGame()` (`rejoinGame` in `useMultiplayerOrchestrator.ts`), which syncs Firestore, resubscribes, and reinitializes presence.

Starting a new single-player game from the start screen also deletes any existing single-player save.

## Serialization and encryption

`serializeGameState()` in `useStoreManager.ts` exports:

```typescript
type SerializedGameState = {
  version: string      // '1.0.0'
  timestamp: number
  gameId: string
  cards: string        // encrypted + hashed card store
  gameData: string
  players: string
  config: string
}
```

Card data in `stores/cardStore.ts`:

- AES-GCM with a **random 12-byte IV**. The IV is stored in front of the ciphertext. It is not `gameId`.
- Key derived with PBKDF2 from `gameId` plus the config salt (`NUXT_PUBLIC_SAVE_INTEGRITY_SALT`, with a hardcoded fallback).
- Integrity hash: FNV-1a mixed, using the associated-data salt from the other stores (`gameId | roundCounter | turnCounter | turnPhase | activePlayer.id | bonusMultiplier | maxRounds | allowViewingsYaku`).
- Legacy plaintext card payloads still load.

Other stores serialize as JSON. Multiplayer snapshots use `exportGameRules()` so personal UI preferences stay local.

## Sync and conflicts

Single-player saves for signed-in players auto-sync after a 1 second debounce (`triggerAutoSync`).

`syncPull` merges by `saveKey`. If the remote timestamp is newer, the remote record **overwrites** the local one. If the local timestamp is newer or equal, the local record stays. There is no field-level merge.

Guest-to-account transfer is `transferGuestToAuthProfile` in `app/composables/useProfile.ts`: pull the remote profile first, then push guest data. A failed pull aborts the transfer.

## Firestore rules

`packages/frontend/firestore.rules`:

**`game_saves`:** the owner may read, create, update, and delete their own documents.

**`multiplayer_games`:**

- Waiting games (`status == 'waiting'`) are readable by any signed-in user so a joiner can preview the match. Active games are readable by the two participants.
- Create is host-only: `p1` is the caller, `p2` is empty, `activePlayer` is the host, `status` is `waiting`.
- Join is a constrained update: empty `p2` becomes the caller, status becomes `active`.
- Live updates: only the current `activePlayer` may change `gameState` / `activePlayer`, except when both `roundAcks` bits are true and a participant deals the next round.
- A player may set only their own `roundAcks` bit. `finalSeen` is part of the live-update field set.
- Status may move `waiting → abandoned` or `active → completed | abandoned | cancelled`.

Invite codes live in `invite_codes`. See [multiplayer-implementation.md](./multiplayer-implementation.md).

## Migrations

1. **localStorage → IndexedDB.** Flag `hanafuda-saves-migrated`. Old keys including `hanafuda-current-save` become `hanafuda-save-single`.
2. **IndexedDB key format.** Per-user flag `hanafuda-keys-migrated-v2-{uid}`. Old keys collapse to `hanafuda-save-single` or `hanafuda-save-multiplayer`, keeping the most recent save per mode.

Both migrations live in `useStoreManager.ts`.

## Start screen

`StartScreen.vue` shows Resume Game when a single-player save exists. Signed-in players also see Resume Match or **New Match**. New Match opens `NewMatchModal` (create or join). Guests do not see the multiplayer section.

On mount, a local multiplayer save is checked against Firestore. If the remote game is missing or not `active`, the local save is deleted.

## Key files

- `app/composables/useDexBee.ts` — IndexedDB schema
- `app/composables/useStoreManager.ts` — serialization, slots, sync
- `app/composables/adapters/useGameSavesSyncAdapter.ts` — personal save sync
- `app/composables/adapters/useMultiplayerSyncAdapter.ts` — shared match sync
- `stores/cardStore.ts` — AES-GCM and integrity hash
- `app/components/StartScreen.vue` — resume and New Match
- `app/pages/index.vue` — single-player save deletion and multiplayer rejoin
- `types/profile.ts` — `GameSaveRecord`, `MultiplayerGame`
- `firestore.rules` — collection rules
