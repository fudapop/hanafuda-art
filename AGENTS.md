# Agent instructions

This file is the entry point for coding agents. Read it before changing the repository, then open the linked doc for the area you are touching. Human contributors start at [CONTRIBUTING.md](./CONTRIBUTING.md).

## Rules

- Use `pnpm`. Do not use `npm` or `yarn`.
- Write Conventional Commits with a scope, for example `fix(frontend): ...`.
- Squash-merge pull requests. Do not create merge commits on `main`. Feature branches named `feat/**` collect a stack of squash-merged pull requests, then that branch rebase-merges into `main`.
- A player-facing pull request adds one bullet under `## Recent changes` in `packages/frontend/content/en/misc/changelog.md` and does not bump the version. Internal, infra, CI, docs, tests, and refactors add no changelog bullet.
- Do not bump `packages/frontend/package.json` `version` in a normal pull request. That field is the version players see.
- Releases are cut every Sunday at 00:00 UTC by `.github/workflows/release.yml`, and when that workflow is run manually. `pnpm release` still prepares the version bump locally: it moves `Recent changes` into a dated section and leaves an empty `## Recent changes` heading. The workflow tags `vYYYY.M.MICRO` after the release commit reaches `main`. Do not tag by hand.
- Coding agents push branches only and never open pull requests. The owner's account opens pull requests.
- Cursor Bugbot is the only automatic reviewer. It comments only when it finds something, so a passing `Cursor Bugbot` check with no comments means a clean review. CodeRabbit runs only with the `review:coderabbit` label, and Greptile also runs only when a maintainer adds its label. Do not add those labels yourself.
- Before pushing, run tests, typecheck, and lint.
- A pull request that changes documented behavior must update that doc in the same pull request.

## Releases

Players see one version: `packages/frontend/package.json` `"version"`. `backend`, `shared`, `rules`, and `landing` stay at `0.1.0`. Version format, changelog style, the Sunday release workflow, and translation catch-up are in [docs/development.md](./docs/development.md#releases).

## Documentation

| Doc | What it covers |
| --- | --- |
| [docs/development.md](./docs/development.md) | Stack, directory structure, coding conventions, local setup |
| [docs/ci-and-branching.md](./docs/ci-and-branching.md) | CI triggers, `feat/**` flow, test commands |
| [docs/game-saves-architecture.md](./docs/game-saves-architecture.md) | IndexedDB saves, Firestore sync, encryption |
| [docs/multiplayer-implementation.md](./docs/multiplayer-implementation.md) | Real-time matches, invites, rejoin, disconnect |
| [docs/presence-implementation.md](./docs/presence-implementation.md) | RTDB presence for multiplayer sessions |
| [docs/backend-and-leaderboard.md](./docs/backend-and-leaderboard.md) | Cloud Run API, App Check, leaderboard writes |
| [docs/assets.md](./docs/assets.md) | R2 layout, CORS, publishing card art, offline worker |
| [docs/infrastructure-architecture.md](./docs/infrastructure-architecture.md) | Two-tier Terraform and CI identities |
| [infra/README.md](./infra/README.md) | Terraform roots, GitHub variables, local checks |
| [packages/frontend/stores/README.md](./packages/frontend/stores/README.md) | Pinia stores and save slots |
| [packages/rules/README.md](./packages/rules/README.md) | Pure koi-koi rules package |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Human contributor and artist notes |
| [README.md](./README.md) | Player-facing project overview |
