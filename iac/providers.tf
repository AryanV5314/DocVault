terraform {
  # 1.6.0 crashes with "value is marked, so must be unmarked first" during
  # validate (fixed in 1.6.1); CI pins 1.17.2.
  required_version = ">= 1.6.1"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # ---------------------------------------------------------------------------
  # Remote state: Amazon S3 + DynamoDB locking
  # ---------------------------------------------------------------------------
  # This is a PARTIAL backend configuration. bucket / key / region /
  # dynamodb_table are supplied at runtime via
  #   terraform init -reconfigure -backend-config="bucket=..." ...
  # (see .github/workflows/iac-deploy.yml and .github/workflows/iac-destroy.yml;
  # iac-validate.yml only runs fmt/validate, never against the real backend).
  # State is never stored locally or managed by an individual; it lives in the
  # versioned, encrypted S3 bucket provisioned by iac/backend/ and is locked
  # via DynamoDB so concurrent runs cannot corrupt it.
  backend "s3" {
    encrypt = true
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = merge(
      {
        Project     = var.project_name
        Environment = var.environment
        ManagedBy   = "Terraform"
      },
      var.extra_tags
    )
  }
}
