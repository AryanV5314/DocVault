output "state_bucket_name" {
  description = "S3 bucket name used for remote Terraform state."
  value       = local.state_bucket_name
}

output "lock_table_name" {
  description = "DynamoDB table name used for Terraform state locking."
  value       = local.lock_table_name
}

output "aws_region" {
  description = "AWS region hosting the state bucket and lock table."
  value       = var.aws_region
}