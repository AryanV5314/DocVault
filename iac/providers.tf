terraform {
  # S3 native state locking (`use_lockfile`) needs Terraform >= 1.10; CI pins
  # 1.17.2. (1.6.0 also crashes with "value is marked, so must be unmarked
  # first" during validate — fixed in 1.6.1.)
  required_version = ">= 1.10.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # ---------------------------------------------------------------------------
  # Remote state: Amazon S3 (versioned + encrypted) with native S3 locking
  # ---------------------------------------------------------------------------
  # This is a PARTIAL backend configuration. bucket / key / region /
  # use_lockfile are supplied at runtime via
  #   terraform init -reconfigure -backend-config="bucket=..." ...
  # (see .github/workflows/iac-deploy.yml and .github/workflows/iac-destroy.yml;
  # iac-validate.yml only runs fmt/validate, never against the real backend).
  # State is never stored locally or managed by an individual; it lives in the
  # versioned, encrypted S3 bucket provisioned by iac/backend/ and is locked
  # natively by S3 (`use_lockfile`) so concurrent runs cannot corrupt it.
  # The DynamoDB lock table is no longer required (deprecated in Terraform 1.10+).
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
