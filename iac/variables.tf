variable "project" {
  type    = string
  default = "docvault"
}
variable "environment" {
  type    = string
  default = "prod"
}
variable "region" {
  type    = string
  default = "ap-south-1"
}
variable "dr_region" {
  type    = string
  default = "ap-southeast-1"
}
variable "enable_dr" {
  type        = bool
  default     = false
  description = "Aurora Global Database secondary + S3 replication in dr_region. Needs db.r*/x* instance classes."
}

# ---- custom domain (OPTIONAL) -------------------------------------------------
# Leave both empty until you own a domain. The site then runs on the Amplify branch
# URL (https://main.<app id>.amplifyapp.com) and everything works. To add the domain
# later: create a Route 53 public hosted zone, fill in the two values and
# `terraform apply`; Amplify issues the certificate and writes the DNS records.
# Set both or none. (The admin console has no public domain: it is private and
# reached through the SSM tunnel, see setup.md.)
variable "domain_name" {
  type        = string
  default     = ""
  description = "Public app domain, e.g. docvault.example.com (empty = use the Amplify URL)."
}
variable "hosted_zone_name" {
  type        = string
  default     = ""
  description = "Existing Route 53 public hosted zone, e.g. example.com (empty = no custom domain). domain_name must be this zone or a subdomain of it."
}
variable "ses_from_email" {
  type        = string
  default     = ""
  description = "Sender address when there is no domain (a single address that SES verifies by email). Defaults to admin_email. Ignored when a domain is set."
}
variable "alarm_email" { type = string }

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}
variable "availability_zones" {
  type    = list(string)
  default = ["ap-south-1a", "ap-south-1b"]
}

# --- data tier
variable "aurora_engine_version" {
  type        = string
  default     = "8.0.mysql_aurora.3.08.2"
  description = "Check: aws rds describe-db-engine-versions --engine aurora-mysql --query 'DBEngineVersions[].EngineVersion'"
}
variable "db_instance_class" {
  type    = string
  default = "db.r6g.large"
}
variable "db_instance_count" {
  type    = number
  default = 2
}
variable "db_name" {
  type    = string
  default = "docvault"
}
variable "redis_node_type" {
  type = string
  # Same 0.5 GiB as cache.t4g.micro, which frequently reports "does not have
  # sufficient capacity" for ap-south-1a/1b and leaves the replication group in
  # create-failed. cache.t3.micro (x86) has capacity in both AZs.
  default = "cache.t3.micro"
}

# --- compute
variable "image_tag" {
  type        = string
  description = "Image tag for the FIRST deployment (git sha pushed by scripts/bootstrap-images.sh). CI manages it afterwards."
}
variable "services" {
  type = map(object({
    cpu         = number
    memory      = number
    min         = number
    max         = number
    spot_weight = number
  }))
  # One task per service is enough while the stack is idle, and ECS adds another
  # task as soon as the average CPU passes 70% (see modules/ecs), up to 4 per
  # service. Spot capacity comes first for the API services; admin-service is
  # on-demand only because its single task must not be reclaimed.
  default = {
    "user-service"     = { cpu = 512, memory = 1024, min = 1, max = 4, spot_weight = 1 }
    "document-service" = { cpu = 1024, memory = 2048, min = 1, max = 4, spot_weight = 1 }
    "content-service"  = { cpu = 256, memory = 512, min = 1, max = 4, spot_weight = 2 }
    "admin-service"    = { cpu = 256, memory = 512, min = 1, max = 4, spot_weight = 0 }
  }
}
variable "max_upload_mb" {
  type        = number
  default     = 9
  description = "API Gateway HTTP APIs cap request/response payloads at 10 MB, so keep this at 9 or lower."
}
variable "enable_ecs_exec" {
  type    = bool
  default = false
}
variable "enable_deletion_protection" {
  type        = bool
  default     = false
  description = <<-EOT
    false (default while testing) keeps `terraform destroy` clean: the ALB and Aurora cluster
    have no deletion protection, Aurora takes no final snapshot, secrets are deleted
    immediately instead of waiting out a recovery window, and S3/ECR wipe their contents.
    Set true for a production account: protects the ALB and database from accidental deletion,
    takes a final DB snapshot, and keeps deleted secrets recoverable for 7 days.
  EOT
}
variable "log_retention_days" {
  type    = number
  default = 90
}

# --- edge / ops
variable "api_throttle_rate" {
  type    = number
  default = 200
}
variable "api_throttle_burst" {
  type    = number
  default = 400
}

# --- email
variable "ses_from_local_part" {
  type    = string
  default = "no-reply"
}
variable "admin_email" {
  type        = string
  description = "Email of the first admin account created on first boot."
}
variable "trusted_proxy_hops" {
  type        = number
  default     = 3
  description = "Proxies appending to X-Forwarded-For: Amplify (CloudFront), API Gateway, ALB."
}

variable "enable_bastion" {
  type        = bool
  default     = true
  description = "Tiny private EC2 that hosts the SSM tunnel to the admin console and Grafana. Set false only if your account cannot launch EC2 instances; the website and APIs still deploy but the admin console is then unreachable."
}
variable "bastion_instance_type" {
  type        = string
  default     = "t3.micro"
  description = "Tiny private EC2 used only as the SSM tunnel endpoint. t3.micro is free-tier eligible; larger/ARM types need a paid account."
}

# ---- CI identity (GitHub Actions) --------------------------------------------
variable "create_ci_iam_user" {
  type        = bool
  default     = false
  description = "Create the least-privilege IAM user for GitHub Actions static credentials."
}
variable "ci_iam_user_name" {
  type    = string
  default = "docvault-github-ci"
}
variable "ci_policy_arn" {
  type        = string
  default     = null
  description = "Reuse an existing CI policy ARN instead of creating one."
}
variable "create_ci_access_key" {
  type    = bool
  default = false
}
variable "enable_github_oidc" {
  type    = bool
  default = false
}
variable "create_oidc_provider" {
  type    = bool
  default = true
}
variable "github_org" {
  type    = string
  default = "AryanV5314"
}
variable "github_repo" {
  type    = string
  default = "DocVault"
}
variable "github_branches" {
  type    = list(string)
  default = ["main"]
}
variable "extra_tags" {
  type    = map(string)
  default = {}
}
