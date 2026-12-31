# `@hanafuda/rules`

Pure koi-koi rules for hanafuda-art. `deal(seed, options)` and
`applyAction(state, action)` return the next serializable state plus a list of
moves (`deal`, `play-from-hand`, `match`, `draw-from-deck`,
`capture-to-collection`, `yaku-completed`, `koi-koi-decision`, `round-end`).
Card names are the Japanese romanizations already used in saves, Firestore
snapshots, and R2 asset paths.

The package uses `@fudapop/hanafuda-js` `^0.4.1` for card data, bidirectional
name lookups, yaku checks, and `checkTeyaku`. It does **not** use
`createKoiKoiGame`.

Fixtures in `fixtures/` were recorded by playing the current hanafuda-art
rules headlessly (CPU vs CPU). Parity tests replay those fixtures through
this package.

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

## Scripts

```bash
pnpm -F @hanafuda/rules test
pnpm -F @hanafuda/rules record-fixtures
```

`record-fixtures` regenerates JSON from the snapshot of the current utils in
`scripts/current-cards.ts` and `scripts/current-yaku.ts`.
