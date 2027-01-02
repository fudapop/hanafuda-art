# Bugbot review rules

The repository rules live in [AGENTS.md](../AGENTS.md). These are the ones to enforce in review.

## Flag

- A player-facing change with no bullet under `## Recent changes` in `packages/frontend/content/en/misc/changelog.md`. Internal, infra, CI, docs, test, and refactor changes need no bullet. Work that stays behind the `?table=next` flag needs no bullet while it is unreleased.
- A change to `packages/frontend/package.json` `version` outside a release commit.
- `npm` or `yarn` commands, lockfiles, or docs. This repo uses `pnpm`.
- A change to documented behavior that does not update the doc in the same pull request. [AGENTS.md](../AGENTS.md) lists the docs.
- Secrets, tokens, or keys that are committed, logged, or printed. This includes CI steps that echo them.
- Firestore rules that let clients write the `leaderboard` collection. Only the backend writes it.
- Game logic in the frontend that bypasses `packages/rules`. Turn, match, and yaku logic belongs in the rules engine.

## Do not flag

- Calling koi-koi and then running out of cards ends the round in a draw. That is intended. A round where Stop was called keeps its saved result.
- Machine-translated changelog and content files under `packages/frontend/content/` other than `en/`. The i18n workflow generates them.
