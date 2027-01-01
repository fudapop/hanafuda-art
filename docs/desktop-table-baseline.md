# Desktop table performance baseline

Recorded against the current (classic) koi-koi table so later motion-table PRs
can compare the same script. There is no iPhone baseline; desktop is the
comparison target for this phase.

## How to rerun

Build and preview the frontend, then run the script from `packages/frontend`:

```bash
NUXT_TELEMETRY_DISABLED=1 API_KEY=test-api-key RECAPTCHA_KEY=test-recaptcha-key pnpm build
HOST=127.0.0.1 PORT=8888 node .output/server/index.mjs
BASE_URL=http://127.0.0.1:8888 node scripts/desktop-table-baseline.mjs
```

The script lives at `packages/frontend/scripts/desktop-table-baseline.mjs`.
It writes `docs/desktop-table-baseline.json`. Set `TABLE=next` to open
`/?table=next` and write `docs/desktop-table-baseline-next.json`.

Conditions for the numbers below:

- Production preview (`nuxt build` + Nitro), not the Vite dev server
- Headless Chrome, desktop viewport 1280×800
- CPU throttling 4× during the scripted game
- Lighthouse mobile form factor against the start screen

Gameplay windows include the script's own waits, so `durationMs` is not pure
animation time. Compare frame averages, p95, dropped frames (>32 ms), and
long-task totals.

## Numbers (2026-12-31)

| Phase | Frames | Avg frame | p95 frame | Max frame | Frames >32 ms | Long tasks | Long-task total | Long-task max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Deal | 153 | 28.76 ms | 100 ms | 266.7 ms | 22 | 2 | 281 ms | 201 ms |
| Play | 231 | 17.39 ms | 16.8 ms | 83.3 ms | 5 | 2 | 162 ms | 97 ms |
| Capture | 628 | 16.90 ms | 16.8 ms | 50 ms | 6 | 2 | 107 ms | 56 ms |

Lighthouse mobile (start screen):

| Metric | Value |
| --- | ---: |
| Performance score | 0.44 |
| First contentful paint | 10314 ms |
| Largest contentful paint | 10314 ms |
| Total blocking time | 461 ms |
| Cumulative layout shift | 0 |
| Speed Index | 10314 ms |

Raw JSON: [desktop-table-baseline.json](./desktop-table-baseline.json).

## Next table (2027-01-01)

Same script, production preview, 1280×800, 4× CPU throttle, against `/?table=next`.
The deal window is the comparison that matters most: the next table animates the
deal, and the classic table deals with CSS. Gameplay `durationMs` still includes
the script waits.

| Phase | Frames | Avg frame | p95 frame | Max frame | Frames >32 ms | Long tasks | Long-task total | Long-task max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Deal | 168 | 26.49 ms | 83.3 ms | 266.7 ms | 25 | 2 | 224 ms | 147 ms |
| Play | 425 | 16.94 ms | 16.8 ms | 50 ms | 5 | 1 | 69 ms | 69 ms |
| Capture | 535 | 17.26 ms | 16.8 ms | 99.9 ms | 9 | 1 | 92 ms | 92 ms |

Deal compared with the classic table: average frame 26.49 ms vs 28.76 ms, p95
83.3 ms vs 100 ms, long-task total 224 ms vs 281 ms, long-task max 147 ms vs
201 ms. Dropped frames over 32 ms were 25 vs 22.

Lighthouse mobile (start screen):

| Metric | Value |
| --- | ---: |
| Performance score | 0.43 |
| First contentful paint | 10455 ms |
| Largest contentful paint | 10530 ms |
| Total blocking time | 518 ms |
| Cumulative layout shift | 0 |
| Speed Index | 10455 ms |

Raw JSON: [desktop-table-baseline-next.json](./desktop-table-baseline-next.json).
