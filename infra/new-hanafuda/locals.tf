locals {
  github_repository         = "fudapop/hanafuda-art"
  workload_identity_pool_id = "github"

  # Same provider resource the Firestore deploy workflow reads from
  # GCP_WORKLOAD_IDENTITY_PROVIDER. The pool and provider are created in
  # infra/bootstrap; this stack only binds the deploy service account to it.
  workload_identity_provider = "projects/${data.google_project.current.number}/locations/global/workloadIdentityPools/${local.workload_identity_pool_id}/providers/github"

  # attribute.ref, not attribute.repository. The pool also has a pull-request
  # provider, and a repository principal would let those tokens deploy rules.
  # The shared provider also rejects pull_request_target. This member requires
  # the ref again, because that pool still has a pull-request provider.
  firestore_deploy_principal = "principalSet://iam.googleapis.com/projects/${data.google_project.current.number}/locations/global/workloadIdentityPools/${local.workload_identity_pool_id}/attribute.ref/refs/heads/main"

  # Same main-branch limit as Firestore deploy. The translation workflow runs
  # from main. A repository principal would let a pull request call Vertex AI.
  translate_principal = "principalSet://iam.googleapis.com/projects/${data.google_project.current.number}/locations/global/workloadIdentityPools/${local.workload_identity_pool_id}/attribute.ref/refs/heads/main"

  budget_amount_set   = trimspace(var.budget_amount) != ""
  billing_account_set = trimspace(var.billing_account_id) != ""
  budget_enabled      = local.budget_amount_set && local.billing_account_set
  firestore_deploy_roles = toset([
    "roles/firebaserules.admin",
    "roles/datastore.indexAdmin",
    "roles/firebase.viewer",
  ])

  # Empty TF_VAR_region used to mean "no regional resources yet". Cloud Run
  # and Artifact Registry need a region, so empty still means us-west4.
  region = trimspace(var.region) != "" ? trimspace(var.region) : "us-west4"

  backend_services = toset([
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "firebaseappcheck.googleapis.com",
  ])

  # Same main-branch limit as Firestore deploy. A repository principal would
  # let a pull request push an image and replace the Cloud Run revision.
  backend_deploy_principal = "principalSet://iam.googleapis.com/projects/${data.google_project.current.number}/locations/global/workloadIdentityPools/${local.workload_identity_pool_id}/attribute.ref/refs/heads/main"

  backend_runtime_roles = toset([
    # App Check JWT verification uses public JWKS. This role is the
    # least-privilege grant Firebase documents for a custom backend.
    "roles/firebaseappcheck.tokenVerifier",
    # Admin SDK reads and writes Firestore, starting with leaderboard/{uid}.
    "roles/datastore.user",
  ])

  terraform_apply_service_account = "terraform-apply@${var.project_id}.iam.gserviceaccount.com"
}

resource "terraform_data" "budget_inputs" {
  lifecycle {
    precondition {
      condition     = local.budget_amount_set == local.billing_account_set
      error_message = "Set billing_account_id and budget_amount together, or leave both empty to skip the budget."
    }
  }
}
