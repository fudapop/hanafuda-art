# `@hanafuda/rules`

Pure koi-koi rules for hanafuda-art. `deal(seed, options)` and `applyAction(state, action)` return the next serializable state plus a list of moves.

Card names are the Japanese romanizations already used in saves, Firestore snapshots, and R2 asset paths.

The package uses `@fudapop/hanafuda-js` `^0.4.1` for card data, bidirectional name lookups, yaku checks, and `checkTeyaku`. It does **not** use `createKoiKoiGame`.

The live frontend does not run this package's turn engine. `packages/frontend/app/utils/yaku.ts` and `packages/frontend/app/utils/cards.ts` re-export scoring and card helpers from `@hanafuda/rules`. Turn pacing stays in the Pinia stores.

## Actions

`GameAction` in `src/types.ts`:

| Action | When it is legal |
| --- | --- |
| `{ type: 'play', card, match? }` | `select` phase; optional `match` when two field cards share the month |
| `{ type: 'draw' }` | `draw` phase |
| `{ type: 'match', card }` | `match-hand` or `match-draw` |
| `{ type: 'decide', choice: 'stop' \| 'koi-koi' }` | After a completed yaku |
| `{ type: 'next-round' }` | After the round ends and the match is not over |

## Moves

`applyAction` and `deal` emit moves such as `deal`, `play-from-hand`, `match`, `draw-from-deck`, `discard`, `capture-to-collection`, `yaku-completed`, `koi-koi-decision`, `redeal`, and `round-end`.

- `discard` — a drawn card with no month match goes to the field
- `redeal` — field teshi or kuttsuki reshuffles and deals again (`dealRound` in `src/deal.ts`)

## Deck, shuffle, and RNG

`DECK` is calendar month order, matching `@fudapop/hanafuda-js`. `shuffle` / `shuffleWith` are unbiased Fisher-Yates. Seeded play uses mulberry32 (`createRng`). The live table still shuffles with `Math.random` through the same Fisher-Yates helper.

## Exhaustion

When both hands are empty, the round ends. **Stop** with a saved result keeps that result. Calling koi-koi and then running out of cards is a **draw** by design.

A match ends after the configured number of rounds (3, 6, or 12) or when either player's match score hits 0 (`scoreMatch` in `src/scoring.ts`).

## hanafuda-js vs hanafuda-art

Where the library and the current game disagree, hanafuda-art wins.

| Topic | hanafuda-js 0.4.1 | hanafuda-art (this package) |
| --- | --- | --- |
| Game loop | `createKoiKoiGame` turn engine | Not used. This package owns deal, play, koi-koi, and round end. |
| Card type name | `chaff` | `plain` |
| Viewing points | Default 5, configurable | 5, same as the live table |
| `KOIKOI_RULES` viewing | Seasonal only, seasonal bonus (March/August double), weather | Viewing always scores 5 in any month; no weather |
| Viewings option | `ALWAYS` / `LIMITED` / `NEVER` on the checker | `allow` / `limited` / `none` applied after `checkAll`, matching CollectionArea |
| Tsuki-fuda | `checkTsukiFuda(collection, currentMonth)` | Same four month cards, but only in a 12-round game; 3- and 6-round games set month 0 and the yaku cannot complete |
| Sake cup as kasu | `chaff.countSakeCup` | Same option (`wild`); implemented by adding `kiku-ni-sakazuki` to `YAKU.kasu.cards` |
| Teyaku cards | `checkTeyaku` returns name and points | Same detection; teshi still reports the four matching cards, kuttsuki reports the whole set |
| Double over seven | Not part of the scoring helpers used here | Applied to the base yaku score before the koi-koi multiplier |
| Koi-koi multiplier | Engine-specific | Starts at 1 and increments on each koi-koi call |
| Exhaustion | Engine-specific | Both hands empty ends the round. STOP keeps a saved yaku. Koi-koi with no cards left is a draw. |
| Field teyaku | Redeal condition | Redeal: reshuffle and deal again |
| Hand teyaku | Instant 6-point win | Instant 6-point win, no koi-koi decision |

## Fixtures

Fixtures in `fixtures/` were recorded from frozen snapshots of the live utils (`scripts/current-cards.ts`, `scripts/current-yaku.ts`) plus `scripts/current-rules-runner.ts`. Parity tests replay those fixtures through this package.

## Scripts

```bash
pnpm -F @hanafuda/rules test
pnpm -F @hanafuda/rules record-fixtures
```

`record-fixtures` regenerates JSON with `scripts/record-fixtures.ts`, which calls `playCurrentRulesGame` from `scripts/current-rules-runner.ts`.
