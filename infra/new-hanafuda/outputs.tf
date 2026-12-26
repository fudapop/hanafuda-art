output "gcp_workload_identity_provider" {
  description = "Value for the GitHub variable GCP_WORKLOAD_IDENTITY_PROVIDER."
  value       = local.workload_identity_provider
}

output "gcp_project_id" {
  description = "Value for the GitHub variable GCP_PROJECT_ID."
  value       = var.project_id
}

output "gcp_firestore_deploy_service_account" {
  description = "Value for the GitHub variable GCP_FIRESTORE_DEPLOY_SERVICE_ACCOUNT."
  value       = google_service_account.firestore_deploy.email
}

output "gcp_translate_service_account" {
  description = "Value for the GitHub variable GCP_TRANSLATE_SERVICE_ACCOUNT."
  value       = google_service_account.translate.email
}

output "billing_budget" {
  description = "Budget resource name, or null when the billing account and amount are unset."
  value       = one(module.budget[*].name)
}

output "cloud_run_service_url" {
  description = "Default Cloud Run URL for the backend API. Domain mapping is not configured here."
  value       = google_cloud_run_v2_service.backend.uri
}

output "cloud_run_service_name" {
  description = "Cloud Run service name for packages/backend."
  value       = google_cloud_run_v2_service.backend.name
}

output "cloud_run_region" {
  description = "Region of the Cloud Run service and Artifact Registry repository."
  value       = local.region
}

output "artifact_registry_repository_url" {
  description = "Docker repository URL prefix. Images are tagged under this path."
  value       = "${local.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.backend.repository_id}"
}

output "gcp_backend_deploy_service_account" {
  description = "Value for the GitHub variable GCP_BACKEND_DEPLOY_SERVICE_ACCOUNT."
  value       = google_service_account.backend_deploy.email
}
