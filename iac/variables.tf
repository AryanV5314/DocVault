variable "project_name" {
  description = "Project name used for resource naming and tags."
  type        = string
  default     = "docvault"
}

variable "environment" {
  description = "Deployment environment label (for example: prod, staging, shared)."
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "AWS region where Amazon ECR repositories are provisioned."
  type        = string
  default     = "ap-south-1"
}

variable "ecr_repo_prefix" {
  description = "Prefix for ECR repository names; must match ECR_REPO_PREFIX in GitHub Actions (default: docvault)."
  type        = string
  default     = "docvault"
}

variable "services" {
  description = "Application services whose Docker images are built and pushed by CI."
  type        = list(string)
  default = [
    "content-api",
    "admin-api",
    "user-api",
    "document-api",
    "frontend",
    "admin-frontend",
  ]
}

variable "image_tag_mutability" {
  description = "Tag mutability for ECR repositories (MUTABLE allows :latest updates alongside commit SHA tags)."
  type        = string
  default     = "MUTABLE"
}

variable "scan_on_push" {
  description = "Enable Amazon ECR automatic image scanning on push."
  type        = bool
  default     = true
}

variable "encryption_type" {
  description = "ECR image encryption type (AES256 or KMS)."
  type        = string
  default     = "AES256"
}

variable "kms_key_arn" {
  description = "Optional KMS key ARN if encryption_type is KMS."
  type        = string
  default     = null
}

variable "keep_tagged_count" {
  description = "Number of most recent images to retain per ECR repository."
  type        = number
  default     = 20
}

variable "untagged_expire_days" {
  description = "Days before untagged image layers are expired by the ECR lifecycle policy."
  type        = number
  default     = 7
}

variable "force_delete_repositories" {
  description = "Allow Terraform destroy to remove non-empty ECR repositories. Destroy is manual-only, so default is true to delete images inside repos before destroying them."
  type        = bool
  default     = true
}

variable "create_ci_iam_user" {
  description = "Create a least-privilege IAM user for GitHub Actions AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY. Set to false if the user already exists manually."
  type        = bool
  default     = false
}

variable "ci_iam_user_name" {
  description = "IAM user name for GitHub Actions CI."
  type        = string
  default     = "docvault-github-ci"
}

variable "ci_policy_arn" {
  description = "Reuse an existing CI policy ARN instead of creating `docvault-ci-ecr-push`. Set this when the policy already exists in the account (avoids EntityAlreadyExists)."
  type        = string
  default     = null
}

variable "create_ci_access_key" {
  description = "Have Terraform generate an IAM access key (false is safer; create the key in IAM Console instead)."
  type        = bool
  default     = false
}

variable "enable_github_oidc" {
  description = "Optionally create an IAM role for passwordless GitHub OIDC authentication."
  type        = bool
  default     = false
}

variable "create_oidc_provider" {
  description = "Create the GitHub OIDC identity provider in AWS IAM when enable_github_oidc is true."
  type        = bool
  default     = true
}

variable "github_org" {
  description = "GitHub repository owner or organization."
  type        = string
  default     = "AryanV5314"
}

variable "github_repo" {
  description = "GitHub repository name."
  type        = string
  default     = "DocVault"
}

variable "github_branches" {
  description = "Branches allowed to assume the OIDC role (when enable_github_oidc is true)."
  type        = list(string)
  default     = ["main"]
}

variable "enable_amplify_frontend" {
  description = "Create the AWS Amplify app + production branch used for manual frontend CD deployments."
  type        = bool
  default     = true
}

variable "amplify_branch_name" {
  description = "Amplify branch that receives CD deployments (the CD workflow deploys the built site here)."
  type        = string
  default     = "main"
}

variable "amplify_repository" {
  description = "Optional Git repository for Amplify to build from. Leave null to deploy only via manual CD uploads."
  type        = string
  default     = null
}

variable "amplify_access_token" {
  description = "GitHub token Amplify needs only when amplify_repository is set. Store in terraform.tfvars (never commit it)."
  type        = string
  default     = null
  sensitive   = true
}

variable "amplify_environment_variables" {
  description = "Environment variables for the Amplify app builds (for example VITE_API_BASE_URL)."
  type        = map(string)
  default     = {}
}

variable "extra_tags" {
  description = "Additional tags to apply to all resources."
  type        = map(string)
  default     = {}
}

variable "database_name" {
  type        = string
  description = "MySQL database name for the DocVault schema."
  default     = "docvault"
}
variable "database_user" {
  type        = string
  description = "MySQL user created as the RDS master and used by the application."
  default     = "docvault_app"
}
variable "database_password" {
  type        = string
  description = "Database application password. Supply through an untracked terraform.tfvars file; Terraform state is encrypted in S3."
  sensitive   = true
}
variable "database_deletion_protection" {
  type        = bool
  description = "Protect production RDS from accidental deletion. Set false only for an explicitly approved teardown."
  default     = true
}
variable "frontend_url" {
  type        = string
  description = "Public frontend origin allowed by the APIs, e.g. https://main.xxxxx.amplifyapp.com."
  default     = "https://main.d382tlwe2z5tt0.amplifyapp.com"
}
variable "jwt_secret" {
  type        = string
  description = "Random 32+ character JWT signing secret."
  sensitive   = true
}
variable "admin_api_key" {
  type        = string
  description = "Long random break-glass admin API key."
  sensitive   = true
}
variable "admin_email" {
  type        = string
  description = "Initial administrator email."
}
variable "admin_password" {
  type        = string
  description = "Initial administrator password, at least 12 characters."
  sensitive   = true
}
variable "document_encryption_key" {
  type        = string
  description = "Stable random master material used to derive document AES-256-GCM keys. Back it up securely; changing it makes existing files unreadable."
  sensitive   = true
}
variable "ses_smtp_username" {
  type        = string
  description = "SES SMTP credential username for verification and expiry emails."
  sensitive   = true
}
variable "ses_smtp_password" {
  type        = string
  description = "SES SMTP credential password."
  sensitive   = true
}
variable "document_bucket_name" {
  type        = string
  description = "Globally unique S3 bucket name for encrypted document objects."
  default     = ""
}
variable "redis_node_type" {
  description = "ElastiCache Redis node type for the application cache."
  type        = string
  default     = "cache.t4g.micro"
}
variable "redis_node_count" {
  description = "ElastiCache node count; 2 enables Multi-AZ automatic failover."
  type        = number
  default     = 2
}
variable "min_tasks" {
  type        = number
  description = "Minimum ECS tasks per API service."
  default     = 2
}
variable "max_tasks" {
  type        = number
  description = "Maximum ECS tasks per API service."
  default     = 4
}
