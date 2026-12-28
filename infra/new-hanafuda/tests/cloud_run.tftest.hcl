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
