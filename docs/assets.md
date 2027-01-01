# Assets

Public game assets are served from Cloudflare R2 at `https://assets.fudapop.com`. The frontend does not call Supabase. Saved legacy Supabase URLs are rewritten locally by `resolveAssetUrl` in `packages/frontend/app/utils/assetUrls.ts`.

## Current layout

| Item | Value |
| --- | --- |
| Public bucket | `fudapop-static` (`cloudflare_r2_bucket.static` in `infra/new-hanafuda/cloudflare.tf`) |
| Public hostname | `assets.fudapop.com` |
| Card faces | `cards/v1/{design}/{card}.webp` (`CARD_ASSET_REVISION` is `v1`) |
| Card backs | `cards/v1/{design}/card-back.webp` when the design has `backImage` |
| Other namespaces | `avatars/`, `audio/`, `assets/` |
| Private archive | `fudapop-private` — originals, no custom domain, `r2.dev` disabled |

`buildCardFaceUrl(design, card)` builds the public face URL. Design keys are the object-folder names in `designInfo.json` (for example `post-card`, not the display title).

## CORS

`cloudflare_r2_bucket_cors.static` allows credential-free browser reads:

- Origins: `*`
- Methods: `GET`, `HEAD`
- Request headers: `Range`
- Exposed headers: `Content-Range`, `Accept-Ranges`, `Content-Length`
- Max age: 3600 seconds

The offline worker fetches with `mode: 'cors'`. Cached CDN responses need a refresh after the CORS policy is applied.

## Convert and publish card art

`scripts/upload-to-static.ts` is gone. There is no upload script in this repository.

1. Convert source images with `scripts/convert-to-webp.sh` (requires `cwebp`). Default quality is 80. Example: `./scripts/convert-to-webp.sh -i ./source-cards -o ./webp -q 85`.
2. Name each face `{card}.webp` using the Japanese romanization card names already used in the game (`matsu-ni-tsuru.webp`, and so on). Name a back `card-back.webp`.
3. Publish the files to bucket `fudapop-static` at `cards/v1/{design}/{filename}`. Use an operator credential scoped to that bucket. Do not put Cloudflare tokens in Terraform variables, resources, outputs, or state.
4. Add or update the design in `packages/frontend/app/assets/designInfo.json` (and locale copies if the design is player-visible).

Do not publish original artwork to the public bucket. Originals belong in `fudapop-private` under `cards/{design}/{filename}` with the same key mapping and no `static/` prefix.

## Offline asset worker

`packages/frontend/worker/assets.ts` is imported into the PWA service worker. The worker:

- Handles cross-origin `GET`/`HEAD` only.
- Rewrites recognized legacy URLs, then allows only safe keys under `cards/v1/{design}/{file}` or `avatars|audio|assets/...`.
- Fetches the canonical R2 URL with credentials omitted and redirects rejected.
- Caches cards in `r2-cards-v1` (up to 1000 entries) and other public assets in `r2-public-v1` (up to 128 entries), both for one year.
- Serves `HEAD` from the network only.
- Supports a single `Range` request against a complete cached body.

## Privacy rules that still apply

These rules moved from the former `infra/r2-card-assets.md` record. They describe the current storage boundary, not a migration checklist.

- Public reads go through `assets.fudapop.com` on `fudapop-static`. The private archive has no custom domain. `cloudflare_r2_managed_domain.no_custom` sets `enabled = false` because turning off a custom domain does not disable `r2.dev`.
- Absence of a Terraform domain resource does not prove that no out-of-band domain or Worker exposes the private bucket. Operators must inspect those routes.
- `location = "enam"` is a placement hint, honored only on first creation, not a residency guarantee. Private `jurisdiction = "default"` imposes no specific legal residency boundary.
- `lifecycle.prevent_destroy = true` on the private bucket blocks a planned Terraform replacement or deletion while the resource remains configured. It is not an R2 object lock and does not stop console deletes or broad credentials.
- Terraform manages buckets and domains, not objects or credentials.
- Bucket-scoped R2 object tokens work through the S3 API. They are not Terraform administration tokens. The documented bucket-token scope does not provide prefix isolation, append-only writes, or delete denial.
- Plan uses repository secret `CLOUDFLARE_PLAN_API_TOKEN` (read). Apply uses the protected `terraform` environment secret `CLOUDFLARE_APPLY_API_TOKEN`. Keep those tokens out of Actions variables and Terraform variables.
- Do not publish raw state, originals, credentials, full inventories, or signed URLs to public issues or CI artifacts.
- Shutting down the former Supabase project is a separate operator check. R2 privacy does not prove the old public objects are gone.

Local Terraform checks are in [infra/README.md](../infra/README.md#local-checks). They do not prove deployed privacy.
