# Backend and leaderboard

The Cloud Run API publishes public ranking rows. Clients read the leaderboard from Firestore and cannot write it.

## Cloud Run API

Service name: `hanafuda-api` in `us-west4`. The process listens on port **8080** (`packages/backend/src/index.ts`, default `PORT`). Terraform is in `infra/new-hanafuda/cloud_run.tf`. Image deploys come from `.github/workflows/deploy-backend.yml`.

- `GET /api/health` is public and returns `{ status: 'ok', timestamp }`. Cloud Run uses it as the startup probe after the first real image deploy.
- There is no landing page on this service. Unknown routes return JSON `{ error: 'not_found' }` with status 404 (`packages/backend/src/app.ts`).
- The service is reached on its default `*.run.app` URL. Domain mapping for `api.fudapop.com` is not in the current Terraform stack.
- Public invoke uses `invoker_iam_disabled = true`. Application auth is separate.

Local API: `pnpm dev:backend`. Copy `packages/backend/.env.example`. `APP_CHECK_DISABLED=true` is allowed only outside production.

## Auth

Protected routes (`/api/v1/*` and `/api/leaderboard/*`) run, in order:

1. CORS
2. IP rate limit
3. Firebase App Check (`X-Firebase-AppCheck`)
4. Firebase ID token (`Authorization: Bearer ...`)
5. A second rate limit keyed by uid

The runtime service account is `hanafuda-api@...`. It has `roles/firebaseappcheck.tokenVerifier` and `roles/datastore.user` (`infra/new-hanafuda/locals.tf`).

## Leaderboard

Firestore rules (`packages/frontend/firestore.rules`):

- `leaderboard/{uid}`: `allow read: if true`; `allow write: if false`
- `leaderboard_bounds/{uid}`: clients cannot read or write. The API uses this collection so a player cannot erase losses by deleting and republishing the public row.

Rankings reads stay on Firestore (`packages/frontend/app/pages/rankings.vue` and related utils). Writes go through the API:

- `PUT /api/leaderboard/me` — publish the caller's public row. The uid comes from the ID token.
- `DELETE /api/leaderboard/me` — remove the public row. Bounds are retained.

A profile push in `app/composables/adapters/useFirestoreSyncAdapter.ts` writes `users/u_{uid}` first, then calls `PUT /api/leaderboard/me`. A failed or rejected publish does **not** undo the private profile write. Retryable failures return false so the next sync can try again. Non-retryable rejections leave the profile saved.

## CORS

`CORS_ALLOWED_ORIGINS` on Cloud Run, defaulting to `DEFAULT_ALLOWED_ORIGINS` in `packages/backend/src/env.ts`:

- `https://newhanafuda.art`
- `https://www.newhanafuda.art`
- `https://play.fudapop.com`
- `http://localhost:8888`, `http://127.0.0.1:8888`
- `http://localhost:3000`, `http://127.0.0.1:3000`

No wildcards and no `*.pages.dev` preview hosts.

## Backfill

From `packages/frontend`:

```bash
pnpm backfill:leaderboard           # dry-run (default)
pnpm backfill:leaderboard -- --apply
```

The script copies public ranking fields from `users/*` into `leaderboard/{uid}` and deletes leftover `email` fields. It needs Application Default Credentials with Datastore access. See `packages/frontend/scripts/backfill-leaderboard.ts`.

## Related docs

- [infrastructure-architecture.md](./infrastructure-architecture.md)
- [infra/README.md](../infra/README.md)
