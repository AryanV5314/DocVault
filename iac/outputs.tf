output "aws_region" {
  description = "AWS region hosting the ECR repositories."
  value       = var.aws_region
}

output "ecr_registry_id" {
  description = "AWS account ID owning the ECR registry."
  value       = values(module.ecr_repositories)[0].registry_id
}

output "ecr_repository_urls" {
  description = "Map of service name to Amazon ECR repository URI."
  value       = { for service, repo in module.ecr_repositories : service => repo.repository_url }
}

output "ecr_repository_arns" {
  description = "Map of service name to Amazon ECR repository ARN."
  value       = { for service, repo in module.ecr_repositories : service => repo.repository_arn }
}

output "api_base_url" {
  description = "Public API Gateway URL used by the frontend build."
  value       = module.api_gateway.api_base_url
}

output "document_bucket_name" {
  description = "Private S3 bucket storing encrypted document objects."
  value       = module.s3.document_bucket
}

output "database_endpoint" {
  description = "Private RDS MySQL endpoint."
  value       = module.database.endpoint
}

output "redis_primary_endpoint" {
  description = "Private ElastiCache Redis primary endpoint used as the application cache."
  value       = module.redis.primary_endpoint
}

output "maintenance_instance_id" {
  description = "Private SSM instance used for database maintenance and seed import."
  value       = module.network.maintenance_instance_id
}


output "alb_dns_name" {
  description = "Internal application load balancer DNS name."
  value       = module.application.alb_dns_name
}

output "grafana_url" {
  description = "Private Grafana URL. Open it through an SSM port-forward to the internal ALB on port 3001."
  value       = "http://${module.application.alb_dns_name}:3001"
}

output "admin_console_url" {
  description = "Private admin console URL. It only resolves inside the VPC; open it through an SSM port-forwarding session."
  value       = "http://${module.application.alb_dns_name}:8080"
}

output "amplify_app_id" {
  description = "AWS Amplify app ID for the frontend CD workflow (null if enable_amplify_frontend = false)."
  value       = var.enable_amplify_frontend ? module.amplify_frontend[0].app_id : null
}

output "amplify_app_arn" {
  description = "ARN of the frontend Amplify app."
  value       = var.enable_amplify_frontend ? module.amplify_frontend[0].app_arn : null
}

output "amplify_branch_name" {
  description = "Amplify branch that receives CD deployments."
  value       = var.enable_amplify_frontend ? module.amplify_frontend[0].branch_name : null
}

output "amplify_default_domain" {
  description = "Default Amplify domain for the frontend."
  value       = var.enable_amplify_frontend ? module.amplify_frontend[0].default_domain : null
}

output "amplify_branch_url" {
  description = "HTTPS URL of the deployed frontend branch."
  value       = var.enable_amplify_frontend ? module.amplify_frontend[0].branch_url : null
}

output "ci_iam_policy_arn" {
  description = "ARN of the least-privilege IAM policy scoped to DocVault ECR repositories."
  value       = module.ci_ecr_iam.policy_arn
}

output "ci_iam_user_name" {
  description = "IAM user name for GitHub Actions static credentials."
  value       = module.ci_ecr_iam.iam_user_name
}

output "ci_access_key_id" {
  description = "Generated IAM Access Key ID (null if create_ci_access_key = false)."
  value       = module.ci_ecr_iam.access_key_id
}

output "ci_secret_access_key" {
  description = "Generated IAM Secret Access Key (null if create_ci_access_key = false)."
  value       = module.ci_ecr_iam.secret_access_key
  sensitive   = true
}

output "ci_oidc_role_arn" {
  description = "IAM role ARN for GitHub Actions OIDC (null if enable_github_oidc = false)."
  value       = module.ci_ecr_iam.oidc_role_arn
}
