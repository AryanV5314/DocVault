terraform {
  required_version = ">= 1.6.1"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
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

data "aws_caller_identity" "current" {}

locals {
  state_bucket_name = var.state_bucket_name != null ? var.state_bucket_name : "docvault-terraform-state-${data.aws_caller_identity.current.account_id}"
  lock_table_name   = var.lock_table_name != null ? var.lock_table_name : "${var.project_name}-terraform-locks"
}

# ---------------------------------------------------------------------------
# Remote state backend: versioned, encrypted S3 bucket
# ---------------------------------------------------------------------------
resource "aws_s3_bucket" "terraform_state" {
  count  = var.create_backend_resources ? 1 : 0
  bucket = local.state_bucket_name
  tags   = var.extra_tags
}

resource "aws_s3_bucket_versioning" "terraform_state" {
  count  = var.create_backend_resources ? 1 : 0
  bucket = aws_s3_bucket.terraform_state[0].id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "terraform_state" {
  count  = var.create_backend_resources ? 1 : 0
  bucket = aws_s3_bucket.terraform_state[0].id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "terraform_state" {
  count  = var.create_backend_resources ? 1 : 0
  bucket = aws_s3_bucket.terraform_state[0].id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# ---------------------------------------------------------------------------
# State locking: DynamoDB table (single LockID hash key)
# ---------------------------------------------------------------------------
resource "aws_dynamodb_table" "terraform_locks" {
  count          = var.create_backend_resources ? 1 : 0
  name           = local.lock_table_name
  billing_mode   = "PROVISIONED"
  read_capacity  = 5
  write_capacity = 5
  hash_key       = "LockID"

  attribute {
    name = "LockID"
    type = "S"
  }

  tags = var.extra_tags
}