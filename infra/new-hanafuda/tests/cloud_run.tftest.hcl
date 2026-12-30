mock_provider "cloudflare" {}
mock_provider "google" {}

variables {
  cloudflare_account_id = "00000000000000000000000000000000"
  cloudflare_zone_id    = "11111111111111111111111111111111"
}

run "public_cloud_run_without_all_users" {
  command = plan

  assert {
    condition     = google_cloud_run_v2_service.backend.name == "hanafuda-api"
    error_message = "The backend Cloud Run service must stay named hanafuda-api."
  }

  assert {
    condition     = google_cloud_run_v2_service.backend.invoker_iam_disabled == true
    error_message = "Public access must disable the invoker IAM check. Domain Restricted Sharing rejects allUsers bindings."
  }

  assert {
    condition     = google_cloud_run_v2_service.backend.ingress == "INGRESS_TRAFFIC_ALL"
    error_message = "Browser clients reach the API on the default run.app URL, so ingress must stay open."
  }
}

run "runtime_sa_app_check_and_firestore" {
  command = plan

  assert {
    condition = (
      google_project_iam_member.backend_runtime["roles/firebaseappcheck.tokenVerifier"].role
      == "roles/firebaseappcheck.tokenVerifier"
    )
    error_message = "The Cloud Run runtime service account must keep roles/firebaseappcheck.tokenVerifier."
  }

  assert {
    condition = (
      google_project_iam_member.backend_runtime["roles/datastore.user"].role
      == "roles/datastore.user"
    )
    error_message = "The Cloud Run runtime service account must get roles/datastore.user for Firestore Admin SDK access."
  }

  assert {
    condition = toset(keys(google_project_iam_member.backend_runtime)) == toset([
      "roles/datastore.user",
      "roles/firebaseappcheck.tokenVerifier",
    ])
    error_message = "hanafuda-api must receive only App Check token verification and Firestore user roles."
  }
}

run "cloud_run_cors_allowed_origins" {
  command = plan

  assert {
    condition = length([
      for env in google_cloud_run_v2_service.backend.template[0].containers[0].env : env
      if env.name == "CORS_ALLOWED_ORIGINS"
    ]) == 1
    error_message = "hanafuda-api must set CORS_ALLOWED_ORIGINS so the browser allowlist is explicit."
  }

  assert {
    condition = toset(split(",", one([
      for env in google_cloud_run_v2_service.backend.template[0].containers[0].env : env.value
      if env.name == "CORS_ALLOWED_ORIGINS"
      ]))) == toset([
      "https://newhanafuda.art",
      "https://www.newhanafuda.art",
      "https://play.fudapop.com",
      "http://localhost:8888",
      "http://127.0.0.1:8888",
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ])
    error_message = "CORS_ALLOWED_ORIGINS must keep the existing origins and add https://www.newhanafuda.art."
  }

  assert {
    condition = alltrue([
      for origin in split(",", one([
        for env in google_cloud_run_v2_service.backend.template[0].containers[0].env : env.value
        if env.name == "CORS_ALLOWED_ORIGINS"
      ])) : origin != "*" && !endswith(origin, ".pages.dev") && !strcontains(origin, "*")
    ])
    error_message = "CORS_ALLOWED_ORIGINS must list exact origins, with no wildcards or *.pages.dev previews."
  }
}
