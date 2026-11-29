terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

# Grafana is the only monitoring UI and has no other identity provider, so its
# admin password is generated here and injected into the container the same way
# the application secrets are. Read it back with the key `grafana_admin_password`.
resource "random_password" "grafana_admin" {
  length  = 24
  special = false
}

resource "aws_secretsmanager_secret" "runtime" {
  name                    = "${var.name}/runtime"
  recovery_window_in_days = 30
  tags                    = { Name = "${var.name}-runtime" }
}

resource "aws_secretsmanager_secret_version" "runtime" {
  secret_id = aws_secretsmanager_secret.runtime.id
  secret_string = jsonencode({
    database_password       = var.database_password
    jwt_secret              = var.jwt_secret
    admin_api_key           = var.admin_api_key
    admin_email             = var.admin_email
    admin_password          = var.admin_password
    document_encryption_key = var.document_encryption_key
    ses_smtp_username       = var.ses_smtp_username
    ses_smtp_password       = var.ses_smtp_password
    redis_password          = var.redis_password
    grafana_admin_password  = random_password.grafana_admin.result
  })
}
