# Development

Local setup, repository layout, and coding conventions. Agent rules live in [AGENTS.md](../AGENTS.md). CI and branch flow live in [ci-and-branching.md](./ci-and-branching.md).

## Purpose

NewHanafuda.art is a client-side web app for playing Koi-Koi, a traditional Japanese hanafuda card game. Players compete against an AI opponent or in real-time multiplayer matches. A secondary goal is showcasing artwork from various hanafuda artists. Players earn in-game coins to unlock card designs.

**Tech stack:** Nuxt 4 (SSR disabled, pure SPA), Vue 3, TypeScript, Tailwind CSS v4, Pinia, Firebase (Auth/Firestore/RTDB), VueFire.

**Package manager:** pnpm. Always use `pnpm`.

## Directory structure

This is a pnpm monorepo.

```
packages/
  frontend/                   # Nuxt 4 SPA → Cloudflare Pages
    app/                      # Nuxt 4 app directory (primary source code)
      pages/                  # File-based routing (index, rankings, sign-in, results)
      components/             # Vue components organized by feature area
      composables/            # Business logic composables
      utils/                  # Pure functions, adapters, custom directives
      assets/css/             # Tailwind v4 global styles and card CSS
      plugins/                # Nuxt client plugins
      layouts/                # Nuxt layouts
      types/                  # App-scoped type declarations
    stores/                   # Pinia stores
    types/                    # Shared TypeScript type definitions
    i18n/locales/             # Translation JSON files
    content/                  # Nuxt Content markdown (localized static pages)
    lib/                      # lib/utils.ts CSS class helper (`cn`)
    server/                   # tsconfig only; no Nuxt server routes
    build/                    # PWA worker bundling
    worker/                   # Offline asset service worker (`assets.ts`)
  backend/                    # Hono API → Cloud Run
    src/                      # API routes, auth middleware, Firebase Admin
  shared/                     # @hanafuda/shared types & constants
    src/                      # Shared exports
  rules/                      # @hanafuda/rules pure koi-koi rules
    src/                      # deal, applyAction, scoring, seeded RNG
  landing/                    # Static marketing page for fudapop.com
docs/                         # Architecture documentation
infra/                        # Terraform for GCP and Cloudflare R2
scripts/                      # Build, i18n, and release tooling
```

IndexedDB access lives in `packages/frontend/app/composables/useDexBee.ts`, not in `lib/`.

## Local setup

1. Use Node from `.nvmrc` (`24.13.1`). `package.json` `engines` requires `>=22.16.0`. CI pins Node 22.
2. From the repository root: `pnpm install`.
3. Create `packages/frontend/.env` with at least:
   - `API_KEY` — Firebase web API key (`nuxt.config.ts` `vuefire.config.apiKey`)
   - `RECAPTCHA_KEY` — reCAPTCHA v3 site key for App Check (`vuefire.appCheck.key`)
   - Optional: `NUXT_PUBLIC_SAVE_INTEGRITY_SALT` for save hashes, `APPCHECK_DEBUG_TOKEN` in development, `NUXT_PUBLIC_API_BASE_URL` to point at a local API
4. Run `pnpm dev`. The Nuxt dev server listens on port **8888** (`nuxt.config.ts` `devServer.port`).
5. Optional backend: copy `packages/backend/.env.example`, then `pnpm dev:backend` (default port 8080).

Public game assets come from `https://assets.fudapop.com`. See [assets.md](./assets.md).

## Code conventions

### Vue components

- Always `<script setup lang="ts">` (Composition API). No Options API.
- Props via `defineProps<{...}>()` with inline type generics.
- Emits via `defineEmits<{...}>()` with typed event signatures.
- PascalCase filenames (`CollectionArea.vue`, `RoundResults.vue`).

### TypeScript

- Prefer `type` over `interface` for data shapes. Use `as const` for literal tuples.
- Derive types from constants where possible: `type CardName = (typeof DECK)[number]`.
- Import aliases: `~/` for `app/` relative, `~~/` for project root (stores, types).

### Pinia stores

- Only `cardStore` uses Options syntax. `gameDataStore`, `configStore`, and `playerStore` use setup syntax.
- Abbreviated local names: `cs = useCardStore()`, `ps = usePlayerStore()`, `ds = useGameDataStore()`, `config = useConfigStore()`.
- Always use `storeToRefs()` when destructuring reactive state.

### Naming

- **Components:** PascalCase (`.vue`)
- **Composables:** camelCase with `use` prefix (`useCardHandler.ts`)
- **Utilities:** camelCase functions (`matchByMonth`, `getRandomString`)
- **Types:** PascalCase (`PlayerKey`, `CardName`)
- **Constants:** SCREAMING_SNAKE_CASE (`DECK`, `YAKU`, `OPTIONS`)
- **Tests:** `<name>.test.ts` or `<name>.nuxt.test.ts` (co-located in `__tests__/` dirs)

### Styling

- Tailwind CSS v4 with custom theme tokens in `global.css` (`--color-primary`, `--color-hanafuda-red`, etc.).
- Custom utilities via `@utility` (`.card`, `.pri-btn`, `.sec-btn`, `.game-ui-btn`).
- Dark mode via `.dark` class. Mobile-first with custom `xs: 420px` breakpoint.
- UI primitives from shadcn-vue (prefixed with `ui`).

### Composable patterns

- Named arrow function exports: `export const useCardHandler = () => { ... }`.
- `useState` for cross-component shared state within a session.
- Composables call other composables directly (no DI needed).

## Issue tracking

Issues are tracked in Linear via MCP. The repo `.mcp.json` points at `https://mcp.linear.app/mcp` with `FUDAPOP_LINEAR_API_KEY`. Use the Linear MCP tools to list, get, save, and comment on issues, and to browse projects and teams.

When filing bugs or feature requests, include relevant file paths and reproduction steps.

## In-code documentation

- JSDoc shared utility functions and classes with `@param`, `@returns`, and `@throws`.
- Store and composable files should begin with a `@fileoverview` JSDoc block documenting purpose, key features, and a usage example.
- Inline comments for non-obvious logic only.

## Architecture documentation

High-level feature docs live in `docs/`. Planning notes for in-progress work go in `notes/` as `FEAT_PLANNING_<name>.md` or `FIX_PLANNING_<name>.md` (`notes/` is gitignored). Store architecture is documented in `packages/frontend/stores/README.md`.

## Releases

Players see one version: `packages/frontend/package.json` `"version"`, injected as `runtimeConfig.public.version` and linked from the start-screen footer to `/changelog`. `backend`, `shared`, `rules`, and `landing` stay at `0.1.0`. Do not bump those.

Version format is calendar versioning, `YYYY.M.MICRO`, month not zero-padded. The first release in a UTC month is `.0`. Another release in that same month increments `MICRO`. Tags are lightweight and use a `v` prefix (`v2026.4.0`). There are no GitHub Releases.

The English changelog is `packages/frontend/content/en/misc/changelog.md` (root `CHANGELOG.md` is a symlink to it). `/changelog` renders the locale file through Nuxt Content. `ja`, `fr`, `pl`, and `ru` copies are translations of that English file. Heading style is `## [2026.4.0] - 2026-04-05`, then `### Bug Fixes` / `### New Features` / `### UI & Experience Improvements` / `### Performance & Technical Improvements`, then bullets: `- **Short title**: One player-facing sentence.`

Pull requests are stacked and squash-merged, so a version bump in every pull request conflicts and a tag on the pull request branch points at a commit squash-merge throws away. `pnpm release` only prepares files. It does not commit, tag, or push.

### Normal pull request

- Player-visible change (gameplay, UI, auth, privacy, installed-app behavior): add a bullet under `## Recent changes` at the top of the English changelog. Create that heading when it is missing. Leave the version number alone. Leave the other locales alone.
- No player-visible change (docs, CI, tests, refactors, internal tooling, infra): do not touch the changelog or the version.

### Scheduled release

`.github/workflows/release.yml` cuts a release every Sunday at 00:00 UTC. Run the **Release** workflow with `workflow_dispatch` to cut one sooner. The workflow and a second run share a concurrency group so two cuts do not run at once.

1. If `## Recent changes` in the English changelog has no bullets, the run succeeds and does nothing.
2. Otherwise it checks out `main` and runs `pnpm release`. That bumps `packages/frontend/package.json` to the next `YYYY.M.MICRO` and moves the notes under `## Recent changes` to `## [YYYY.M.MICRO] - YYYY-MM-DD`, leaving an empty `## Recent changes` heading for the next notes. The command fails when that heading is missing, duplicated, empty, or only category headings with no bullets.
3. It commits those two files on `release/vYYYY.M.MICRO` and opens a pull request titled `chore(release): vYYYY.M.MICRO`. The pull request is authenticated as the fuda-bot GitHub App (`APP_CLIENT_ID` variable and `APP_PRIVATE_KEY` secret, the same app Translate content uses) so CI starts. Auto-merge is enabled with squash only for that same-repository pull request, and only when its head is the release commit. An open pull request for this version is updated when `main` has new notes, and left as-is when it already matches. An open pull request for an older `release/v*` version from this repository is closed.
4. After that squash merge reaches `main`, the tag job in the same workflow creates lightweight tag `vYYYY.M.MICRO` on that commit when `packages/frontend/package.json` `version` changed and the tag does not already exist. Do not tag the pull request branch, and do not tag by hand.

Localized changelogs are not part of `pnpm release`. Leave `ja` / `fr` / `pl` / `ru` unchanged in the release pull request. After it merges to `main`, `.github/workflows/translate-content.yml` runs `scripts/i18n-translate.ts` on Vertex AI and opens a separate translation pull request. It translates changed release sections while preserving unchanged historical translations. The heading `## Recent changes` stays in English in every locale.

For a manual catch-up, run **Translate content** on `main` with `mode=changed` and `base_ref` set to a commit or tag before the English changes. Enable `dry_run` first to review the plan without API calls or file writes. An open translation pull request may extend the range back to its merge-base, but never narrows the requested range; its locale edits are merged into the plan. Choose `mode=full` only when a complete retranslation is intended.

Do not invent translations by hand or block a release when translation credentials are unavailable. The release pull request says localized changelogs follow separately.

`pnpm release` still works locally (preview with `pnpm release:dry-run`). Optional `--date YYYY-MM-DD` pins the UTC calendar day. A local run prepares the same two files and does not commit, tag, or push. The Sunday workflow is the usual way to open the pull request. A release commit that reaches `main` is tagged by the workflow.
