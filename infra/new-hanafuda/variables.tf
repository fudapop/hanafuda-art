variable "project_id" {
  type        = string
  description = "Existing Google Cloud project. This stack does not create a project."
  default     = "new-hanafuda"
}

variable "region" {
  type        = string
  description = <<-EOT
    Region for Cloud Run and Artifact Registry. Defaults to us-west4, the
    Firestore region. An empty TF_VAR_region is treated as us-west4 so older
    GitHub variable values stay compatible. The bootstrap state bucket keeps
    its own region.
  EOT
  default     = "us-west4"
}

variable "billing_account_id" {
  type        = string
  description = "Billing account id for the monthly budget. Leave empty, together with budget_amount, to skip the budget. There is no default account."
  default     = ""
}

variable "budget_amount" {
  type        = string
  description = "Monthly budget in whole USD. Leave empty, together with billing_account_id, to skip the budget. There is no default amount."
  default     = ""
}

variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare account ID for managing R2 buckets and custom domains."
  default     = ""
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Cloudflare zone ID for fudapop.com to attach R2 custom domains."
  default     = ""
}
