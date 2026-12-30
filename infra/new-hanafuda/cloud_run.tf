# Cloud Run API for packages/backend. Image deploys come from
# .github/workflows/deploy-backend.yml. This stack owns the service shape,
# identities, and Artifact Registry repository. Domain mapping for
# api.fudapop.com is deferred.

resource "google_project_service" "backend" {
  for_each = local.backend_services

  project = var.project_id
  service = each.value

  disable_on_destroy         = false
  disable_dependent_services = false
}

resource "google_artifact_registry_repository" "backend" {
  project       = var.project_id
  location      = local.region
  repository_id = "hanafuda-backend"
  description   = "Docker images for the Cloud Run API in packages/backend."
  format        = "DOCKER"

  cleanup_policy_dry_run = false

  cleanup_policies {
    id     = "delete-untagged"
    action = "DELETE"
    condition {
      tag_state  = "UNTAGGED"
      older_than = "7d"
    }
  }

  cleanup_policies {
    id     = "delete-old-tagged"
    action = "DELETE"
    condition {
      tag_state  = "TAGGED"
      older_than = "30d"
    }
  }

  cleanup_policies {
    id     = "keep-recent-versions"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }

  depends_on = [google_project_service.backend]
}

# Runtime identity. packages/backend verifies Firebase ID tokens with public
# keys and App Check tokens with the Admin SDK. Leaderboard writes use the
# Admin SDK, so this account also gets roles/datastore.user.
resource "google_service_account" "backend_runtime" {
  project      = var.project_id
  account_id   = "hanafuda-api"
  display_name = "Cloud Run API runtime"
  description  = "Runs packages/backend on Cloud Run. No JSON key."

  lifecycle {
    prevent_destroy = true
  }
}

resource "google_project_iam_member" "backend_runtime" {
  for_each = local.backend_runtime_roles

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.backend_runtime.email}"

  depends_on = [google_project_service.backend]
}

# Cloud Run requires iam.serviceAccounts.actAs on the runtime account.
# terraform-apply already has roles/iam.serviceAccountAdmin, which can set
# this binding. The role is not granted on the project.
resource "google_service_account_iam_member" "backend_runtime_terraform_apply" {
  service_account_id = google_service_account.backend_runtime.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${local.terraform_apply_service_account}"
}

resource "google_service_account" "backend_deploy" {
  project      = var.project_id
  account_id   = "backend-deploy"
  display_name = "GitHub Actions Cloud Run deploy"
  description  = "Builds and deploys packages/backend from main. No JSON key."

  lifecycle {
    prevent_destroy = true
  }
}

resource "google_artifact_registry_repository_iam_member" "backend_deploy_writer" {
  project    = var.project_id
  location   = google_artifact_registry_repository.backend.location
  repository = google_artifact_registry_repository.backend.name
  role       = "roles/artifactregistry.writer"
  member     = "serviceAccount:${google_service_account.backend_deploy.email}"
}

# developer can update the service revision. It cannot change the invoker
# IAM policy or invoker_iam_disabled. Terraform owns public access.
resource "google_project_iam_member" "backend_deploy_run" {
  project = var.project_id
  role    = "roles/run.developer"
  member  = "serviceAccount:${google_service_account.backend_deploy.email}"

  depends_on = [google_project_service.backend]
}

resource "google_service_account_iam_member" "backend_runtime_deploy" {
  service_account_id = google_service_account.backend_runtime.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.backend_deploy.email}"
}

resource "google_service_account_iam_member" "backend_deploy_wif" {
  service_account_id = google_service_account.backend_deploy.name
  role               = "roles/iam.workloadIdentityUser"
  member             = local.backend_deploy_principal
}

resource "google_cloud_run_v2_service" "backend" {
  project             = var.project_id
  name                = "hanafuda-api"
  location            = local.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = true
  # Domain Restricted Sharing (constraints/iam.allowedPolicyMemberDomains)
  # rejects allUsers IAM bindings. Disabling the invoker IAM check is the
  # supported way to keep this service publicly reachable. Application
  # auth on /api/v1/* is separate from this Cloud Run check.
  invoker_iam_disabled = true

  template {
    service_account = google_service_account.backend_runtime.email

    scaling {
      min_instance_count = 0
      max_instance_count = 5
    }

    containers {
      # Used only to create the service. The deploy workflow pushes the real
      # image. The hello image listens on 8080 and answers /, not /api/health.
      image = "us-docker.pkg.dev/cloudrun/container/hello"

      ports {
        container_port = 8080
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "CORS_ALLOWED_ORIGINS"
        value = join(",", local.cors_allowed_origins)
      }

      resources {
        cpu_idle = true
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      # TCP lets the placeholder image become ready on the first apply.
      # The deploy workflow replaces this with an HTTP probe on /api/health
      # once the real image is live. ignore_changes keeps that probe.
      startup_probe {
        timeout_seconds   = 3
        period_seconds    = 10
        failure_threshold = 6
        tcp_socket {
          port = 8080
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image,
      template[0].containers[0].startup_probe,
      client,
      client_version,
    ]
  }

  depends_on = [
    google_project_service.backend,
    google_project_iam_member.backend_runtime,
    google_service_account_iam_member.backend_runtime_terraform_apply,
  ]
}
