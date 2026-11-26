variable "project_name" {
  description = "Project name used for resource naming and tags."
  type        = string
  default     = "docvault"
}

variable "environment" {
  description = "Deployment environment label."
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "AWS region where the Terraform state bucket and lock table are created."
  type        = string
  default     = "ap-south-1"
}

variable "state_bucket_name" {
  description = "S3 bucket name for remote Terraform state. If omitted, defaults to docvault-terraform-state-<aws-account-id>."
  type        = string
  default     = null
}

variable "lock_table_name" {
  description = "DynamoDB table name used for Terraform state locking. If omitted, defaults to docvault-terraform-locks."
  type        = string
  default     = null
}

variable "extra_tags" {
  description = "Additional tags to apply to all resources."
  type        = map(string)
  default     = {}
}