# Stores Directory

Pinia stores for game state. Persistence is coordinated by [`useStoreManager`](../app/composables/useStoreManager.ts). Card data and yaku checks come from [`@hanafuda/rules`](../../rules/README.md) through the `app/utils/cards.ts` and `app/utils/yaku.ts` adapters.

## Store Architecture

### Core Stores

#### [cardStore.ts](./cardStore.ts)

Tracks card locations and atomic card operations. This is the only store that uses Pinia Options syntax.

```typescript
const cardStore = useCardStore()
cardStore.dealCards()
cardStore.discard('matsu-ni-tsuru', 'p1')
cardStore.collectCards('p1')
```

- Hand, field, deck, and collection tracking
- Integrity check (48-card deck)
- AES-GCM serialization with a random 12-byte IV and an FNV-1a mixed hash

#### [gameDataStore.ts](./gameDataStore.ts)

Turn phases, rounds, scoring, and match end. Setup syntax.

```typescript
const gameData = useGameDataStore()
gameData.startRound()   // also deals via cardStore.dealCards()
gameData.nextPhase()    // select → draw → collect; returning to select toggles the active player
gameData.saveResult({ winner: 'p1', score: 15 })
gameData.endRound()
```

A match ends after `maxRounds` (3, 6, or 12) or when either player's score hits 0 (`pointsExhausted`).

**Exhaustion:** when both hands are empty, Stop with a saved result keeps that result. Koi-koi and then running out of cards is a draw by design (`endExhaustedRound`).

#### [playerStore.ts](./playerStore.ts)

Player identity, active/inactive state, dealer rotation, and the koi-koi bonus multiplier. Setup syntax.

```typescript
const playerStore = usePlayerStore()
const current = playerStore.activePlayer
playerStore.toggleActivePlayer()
playerStore.reset('p2')
playerStore.incrementBonus()
```

#### [configStore.ts](./configStore.ts)

Rule variations and UI preferences. Setup syntax.

```typescript
const configStore = useConfigStore()
configStore.loadUserSettings({
  rounds: 6,
  viewings: 'limited',
  double: true,
  wild: false,
})

const finalScore = configStore.applyDoubleScoreOption(8) // 16
```

## Store Coordination

### Game Flow Example

```typescript
const gameData = useGameDataStore()
const cardStore = useCardStore()
const playerStore = usePlayerStore()

gameData.startRound() // deals; do not call dealCards() again

if (gameData.checkCurrentPhase('select')) {
  cardStore.discard(selectedCard, playerStore.activePlayer.id)
  gameData.nextPhase() // draw
}

gameData.nextPhase() // collect
gameData.nextPhase() // select, and nextPhase() toggles the active player
```

### Inter-Store Dependencies

```
gameDataStore ←→ playerStore    (active player, dealer rotation)
gameDataStore ←→ cardStore      (round initialization, hand checking)
gameDataStore ←→ configStore    (round limits, scoring rules)
cardStore     ←→ configStore    (wild card rules)
```

## State Persistence

Each store implements `exportSerializedState()` and `importSerializedState(data)`.

```typescript
const { quickSave, quickLoad, listSavedGames } = useStoreManager()

const saveKey = await quickSave()
const saves = await listSavedGames()
const success = await quickLoad() // loads; does not delete
```

Save slots:

- Single-player: `hanafuda-save-single` in IndexedDB, with Firestore sync for signed-in players
- Multiplayer: `hanafuda-save-multiplayer` in IndexedDB, with the shared `multiplayer_games` document as source of truth
- `hanafuda-current-save` is migration-only

`quickLoad()` does not delete. After a single-player resume, `pages/index.vue` calls `deleteSavedGame`. See [docs/game-saves-architecture.md](../../../docs/game-saves-architecture.md).

## Testing

Store tests live in `packages/frontend/stores/__tests__/`.

```bash
pnpm -F @hanafuda/frontend test stores/
```

## Usage Patterns

### In Composables

```typescript
export const useGameLogic = () => {
  const cardStore = useCardStore()
  const gameData = useGameDataStore()
  const playerStore = usePlayerStore()

  const playCard = (card: CardName) => {
    if (gameData.checkCurrentPhase('select')) {
      cardStore.discard(card, playerStore.activePlayer.id)
      gameData.nextPhase()
    }
  }

  return { playCard }
}
```

### In Components

```vue
<script setup lang="ts">
const gameData = useGameDataStore()
const { activePlayer } = storeToRefs(usePlayerStore())
const { hand } = storeToRefs(useCardStore())

const currentPhase = computed(() => gameData.getCurrent.phase)
const playerCards = computed(() => hand.value[activePlayer.value.id])
</script>
```

## Best Practices

1. **Single Responsibility**: Each store manages one domain
2. **Reactive Updates**: Use `storeToRefs()` for reactive data
3. **Type Safety**: Prefer TypeScript `type` aliases for state shapes
4. **Atomic Operations**: Group related state changes in single actions
5. **Error Handling**: Validate inputs and handle edge cases
6. **Testing**: Maintain test coverage

## Store State Shapes

See the store files for the current state types:

- [`CardStoreState`](./cardStore.ts) — card positions and collections
- [`GameDataStoreState`](./gameDataStore.ts) — game progression and history
- [`PlayerStoreState`](./playerStore.ts) — player data and turn state
- [`ConfigStoreState`](./configStore.ts) — settings and preferences
