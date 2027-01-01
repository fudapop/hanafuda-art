# Contributing

Thank you for your interest in the project. Artists, developers, and fellow hanafuda enthusiasts are welcome.

## Goal

Hanafuda has a long history, and new interpretations of the classic designs still appear. The project shares those designs by making them playable online.

## Submitting designs

If you are an artist and would like to contribute artwork, contact us on Discord (`@hamsammich`) or through the Discussions page of the repository.

Card art is published as WebP files on `https://assets.fudapop.com`. The current layout and conversion notes are in [docs/assets.md](./docs/assets.md). Design metadata lives in `packages/frontend/app/assets/designInfo.json`.

## Contributing code

1. Fork the repository, or create a branch if you already have write access.
2. Clone the repository.
3. Install dependencies with `pnpm install` in the repository root. Use Node from `.nvmrc`.
4. Create a branch for your changes.
5. Make your changes.
6. Run tests, typecheck, and lint before you push. Commands are in [docs/ci-and-branching.md](./docs/ci-and-branching.md).
7. Commit with Conventional Commits and a scope, for example `fix(frontend): keep the results panel reachable`.
8. Push the branch. Target `main` unless the owner asked you to stack onto a `feat/**` branch.
9. Open a pull request against that base branch.

Player-facing changes (gameplay, UI, auth, privacy, or the installed app) add one bullet under `## Recent changes` in `packages/frontend/content/en/misc/changelog.md`. Docs, CI, tests, and refactors do not. Do not bump the version. A release is cut every Sunday at 00:00 UTC.

Agent and maintainer rules, including squash merges and documentation updates, are in [AGENTS.md](./AGENTS.md). Local setup is in [docs/development.md](./docs/development.md).

This repository does not currently include a license file or a Code of Conduct file. Card artwork remains the property of the respective artists.
