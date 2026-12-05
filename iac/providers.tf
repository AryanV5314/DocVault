terraform {
  # S3 native state locking (`use_lockfile`) needs Terraform >= 1.10; CI pins 1.17.2.
  required_version = ">= 1.10.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # Partial remote state: S3 (versioned + encrypted) with native S3 locking.
  # bucket / key / region / use_lockfile are supplied by CI with
  # `terraform init -backend-config=...`. The bucket itself is provisioned once
  # by iac/backend/, and iac-validate.yml only ever runs `-backend=false`.
  backend "s3" {
    encrypt = true
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = local.tags
  }
}

# Unused by this configuration. Kept so a state file that still holds the
# retired CloudFront/WAF resources (created by an older revision of these files)
# can destroy them: Terraform refuses to destroy a resource whose provider alias
# is no longer configured.
provider "aws" {
  alias  = "use1"
  region = "us-east-1"

  default_tags {
    tags = local.tags
  }
}

provider "aws" {
  alias  = "dr"
  region = var.dr_region

  default_tags {
    tags = local.tags
  }
}
