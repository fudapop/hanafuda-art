# Infrastructure

Terraform for the `new-hanafuda` Google Cloud project and the Cloudflare R2 asset buckets. Opening a pull request does not apply anything. An operator applies `infra/bootstrap` from a machine with user credentials. After that, GitHub Actions plans `infra/new-hanafuda` on pull requests into `main` and `development`, and applies it from `main` only after someone approves the GitHub environment named `terraform`.

Authentication is Workload Identity Federation through `google-github-actions/auth`. Do not create a JSON key.

Terraform 1.17.2 and the Google provider 8.11.0 are pinned in each root module. The lock files are `.terraform.lock.hcl`.

Public card and media files live on Cloudflare R2. See [docs/assets.md](../docs/assets.md). The two-tier dependency model is in [docs/infrastructure-architecture.md](../docs/infrastructure-architecture.md).

## Layout

| Path | What it manages | Who applies it |
| --- | --- | --- |
| `infra/bootstrap` | State bucket, APIs, Workload Identity pool and providers, Terraform plan and apply service accounts | An operator, from a machine with user credentials |
| `infra/new-hanafuda` | Application identities, monthly billing budget, public R2 assets/domain/CORS, private card-original archive, Artifact Registry, and the Cloud Run API | GitHub Actions, from `main`, after approval |
| `infra/modules/github-wif` | Workload Identity pool and GitHub OIDC providers | Called by bootstrap |
| `infra/modules/budget` | A billing budget with alerts at 50%, 90%, and 100% of actual spend | Called by `new-hanafuda` |

`infra/bootstrap` stores its state in `gs://new-hanafuda-tfstate` with prefix `bootstrap`. `infra/new-hanafuda` uses the same bucket with prefix `new-hanafuda`.

## Current resources

- Project `new-hanafuda` already exists. This Terraform does not create the project or attach billing.
- Cloud Run service `hanafuda-api` and Artifact Registry run in `us-west4` unless `TF_VAR_region` overrides the region. An empty value is treated as `us-west4`. Realtime Database stays in `us-central1`.
- Runtime service account `hanafuda-api` has `roles/firebaseappcheck.tokenVerifier` and `roles/datastore.user` (`infra/new-hanafuda/locals.tf` `backend_runtime_roles`). Leaderboard writes use the Admin SDK.
- Public R2 bucket `fudapop-static` is bound to `assets.fudapop.com`. `cloudflare_r2_bucket_cors.static` allows `GET`/`HEAD` from any origin, with `Range` and the matching expose headers (`infra/new-hanafuda/cloudflare.tf`).
- Private archive `fudapop-private` has no custom domain. Managed `r2.dev` access is disabled.
- Firestore rules and indexes stay in `packages/frontend` and deploy with `firebase deploy`. Terraform only creates the identity that workflow assumes.
- Firebase Auth email templates are not managed here.

## Out of scope

- Cloud Run domain mapping for `api.fudapop.com` is not in this stack. The API is reached on the default `*.run.app` URL.
- Browser CORS for `hanafuda-api` is `CORS_ALLOWED_ORIGINS` on the Cloud Run service. The allowlist is exact origins: `https://newhanafuda.art`, `https://www.newhanafuda.art`, `https://play.fudapop.com`, and the local frontend origins on ports 3000 and 8888. Do not add wildcards or `*.pages.dev` preview hosts. When the variable is unset, `packages/backend` uses the same defaults.
- Public Cloud Run access uses `invoker_iam_disabled = true` on `hanafuda-api`. The organization enforces Domain Restricted Sharing (`constraints/iam.allowedPolicyMemberDomains`), so this stack does not grant `roles/run.invoker` to `allUsers`. Application checks on `/api/v1/*` stay in `packages/backend`.
- Image deploys are not Terraform. `.github/workflows/deploy-backend.yml` builds `packages/backend`, pushes the commit SHA to Artifact Registry, and updates the Cloud Run revision. The deploy command omits `--allow-unauthenticated` and `--no-invoker-iam-check` so it does not rewrite that public-access setting.

## GitHub environment and identities

The apply job waits in the `terraform` environment. Required reviewers should be set, and deployment branches should be `main` only. The plan job does not use an environment.

Sign in locally with `gcloud auth application-default login`. Do not create a JSON key.

Workload Identity:

- Pool `github`, provider `github`: `assertion.repository=='fudapop/hanafuda-art' && assertion.ref=='refs/heads/main' && assertion.event_name!='pull_request_target'`. Firestore deploy, content translation, and backend deploy use this provider.
- Provider `github-pull-request`: this repository and `refs/pull/*`. Used by Terraform plan.
- Pool `github-terraform-apply`: `main`, subject `repo:fudapop/hanafuda-art:environment:terraform`, environment claim `terraform`. Only `terraform-apply` is bound here.

`terraform-plan` can read IAM, enabled APIs, project metadata, Cloud Run, Artifact Registry, and the state object, and can write `*.tflock` objects. It cannot replace the state file. `terraform-apply` can manage service accounts and project IAM and can enable APIs. Neither apply role is `roles/editor` or `roles/owner`.

Do not change these workflows to `pull_request_target`.

## GitHub Actions variables

In `fudapop/hanafuda-art` → Settings → Secrets and variables → Actions → Variables. These are identifiers, not secrets.

| Variable | Value |
| --- | --- |
| `GCP_PROJECT_ID` | `new-hanafuda` |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github` |
| `GCP_TERRAFORM_APPLY_WORKLOAD_IDENTITY_PROVIDER` | Pool `github-terraform-apply`, provider `github` |
| `GCP_FIRESTORE_DEPLOY_SERVICE_ACCOUNT` | `firestore-deploy@new-hanafuda.iam.gserviceaccount.com` |
| `GCP_TRANSLATE_SERVICE_ACCOUNT` | `hanafuda-github-translate@new-hanafuda.iam.gserviceaccount.com` |
| `GCP_BACKEND_DEPLOY_SERVICE_ACCOUNT` | `backend-deploy@new-hanafuda.iam.gserviceaccount.com` |
| `GCP_TERRAFORM_PLAN_WORKLOAD_IDENTITY_PROVIDER` | Provider id `github-pull-request` |
| `GCP_TERRAFORM_PLAN_SERVICE_ACCOUNT` | `terraform-plan@new-hanafuda.iam.gserviceaccount.com` |
| `GCP_TERRAFORM_APPLY_SERVICE_ACCOUNT` | `terraform-apply@new-hanafuda.iam.gserviceaccount.com` |
| `TF_VAR_region` | `us-west4` |
| `TF_VAR_billing_account_id` | Optional. Set together with the amount |
| `TF_VAR_budget_amount` | Optional. Whole US dollars |
| `TF_VAR_cloudflare_account_id` | Cloudflare account ID for the R2 buckets |
| `TF_VAR_cloudflare_zone_id` | Cloudflare zone ID for `fudapop.com` |
| `GCP_LOCATION` | Optional. Translate content default `us-central1`. Use `global` for a global Gemini endpoint |
| `GCP_MODEL` | Optional. Translate content default `gemini-2.5-flash` |

Set `CLOUDFLARE_PLAN_API_TOKEN` as a repository Actions secret with read-only access to the Cloudflare account and zone resources needed by the plan. Set `CLOUDFLARE_APPLY_API_TOKEN` as a secret in the protected `terraform` environment. Restrict both tokens to the relevant account and zone. Never put either token in an Actions variable or Terraform variable.

[Translate content](../.github/workflows/translate-content.yml) calls Vertex AI as `hanafuda-github-translate` (`roles/aiplatform.user`). Manual runs must select `main`. Optional `GCP_LOCATION` and `GCP_MODEL` override the defaults above. Actual translation runs also require `APP_CLIENT_ID` and `APP_PRIVATE_KEY`.

[Release](../.github/workflows/release.yml) reuses that same GitHub App. The repository must allow auto-merge and squash merges.

[Deploy backend](../.github/workflows/deploy-backend.yml) waits for CI on `main`, then deploys `hanafuda-api`. Overall CI success is not enough: the workflow deploys only when the backend checks, plus typecheck and lint, succeeded for the current backend inputs.

Until the plan variables exist, pull-request plans are skipped. `terraform fmt` and `terraform validate` still run. Fork pull requests do not get the plan identity.

The repository is public. A plan comment includes the billing account id and the amount once those variables are set. Do not put secrets in `TF_VAR_` variables.

## Apply

Merging does not apply bootstrap. The apply workflow runs on `main` when `infra/` changes, waits for the `terraform` environment, and applies `infra/new-hanafuda`.

Cloud Run needs that apply before the first backend deploy. If Deploy backend runs first, it fails because `hanafuda-api` does not exist yet.

A pull request that only changes `infra/bootstrap` is formatted and validated. It is not planned against Google Cloud. The plan comment says when bootstrap files changed. Apply bootstrap by hand after those changes.

Terraform plan does not run for pull requests into `feat/**`. See [docs/ci-and-branching.md](../docs/ci-and-branching.md).

## Local checks

No cloud credentials required:

```bash
terraform fmt -check -recursive -diff infra
terraform -chdir=infra/bootstrap init -backend=false -input=false
terraform -chdir=infra/bootstrap validate
terraform -chdir=infra/new-hanafuda init -backend=false -input=false
terraform -chdir=infra/new-hanafuda validate
```

`fmt` is also what CI runs.
