# CI and branching

How pull requests, feature branches, and local checks work. Agent rules are in [AGENTS.md](../AGENTS.md). Local environment setup is in [development.md](./development.md).

## Branches and merges

- `main` is the release branch. Pull requests into `main` are squash-merged. Do not create merge commits on `main`.
- Feature work that spans several pull requests uses a `feat/**` branch. Each pull request squash-merges into `feat/...`. When the stack is complete, that feature branch rebase-merges into `main`.
- `development` is also a CI base branch. Terraform plan runs for pull requests into `main` and `development` only.

Coding agents push branches only and never open pull requests. The owner's account opens pull requests.

## CI

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on:

- pushes to `main`
- pull requests into `main`, `development`, and `feat/**`

A `pull_request` workflow uses the **base** branch's workflow file. A new `feat/**` branch must include the current `ci.yml`, or pull requests into that branch will not run the intended jobs.

Required checks must report on every pull request. CI uses a `changes` job and per-job `if:` skips instead of a workflow-level `paths:` filter, so skipped jobs still report success.

Jobs cover frontend unit tests, rules tests, typecheck, lint, frontend build, Firestore rules tests (Java 21 + emulator), backend build and tests, i18n script tests, and release script tests.

## Terraform plan

[`.github/workflows/terraform-plan.yml`](../.github/workflows/terraform-plan.yml) runs on pull requests into `main` and `development` when `infra/**` or the Terraform workflows change. It does **not** run for pull requests into `feat/**`.

## Local checks

Run these from the repository root unless a command names a package. Use `pnpm`.

```bash
pnpm install
pnpm test                 # frontend Vitest + rules package
pnpm test:rules           # rules package only
pnpm test:backend
pnpm test:i18n
pnpm test:release
pnpm typecheck            # frontend, backend, and rules
pnpm lint                 # frontend, backend, and rules
pnpm -F @hanafuda/frontend test
pnpm -F @hanafuda/frontend test stores/
pnpm -F @hanafuda/frontend test:rules   # Firestore emulator; needs Java
pnpm -F @hanafuda/rules test
pnpm -F @hanafuda/backend test
pnpm release:dry-run
```

Playwright checks live in `packages/frontend/__checks__/`. They are not part of `pnpm test`. Example:

```bash
cd packages/frontend
pnpm exec playwright test __checks__/board-layout.spec.ts --project=chromium
```

Terraform format and validate commands are in [infra/README.md](../infra/README.md#local-checks).
