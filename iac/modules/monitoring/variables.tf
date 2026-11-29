variable "name" {
  description = "Resource name prefix (for example docvault-prod)."
  type        = string
}

variable "region" {
  type = string
}

variable "ecr_repo_prefix" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "private_subnet_ids" {
  type = list(string)
}

variable "task_security_group_id" {
  description = "Shared ECS task security group; Prometheus uses it to reach the APIs on 8000."
  type        = string
}

variable "alb_security_group_id" {
  type = string
}

variable "maintenance_security_group_id" {
  type = string
}

variable "alb_arn" {
  description = "Internal application load balancer that hosts the Grafana listener on 3001."
  type        = string
}

variable "runtime_secret_arn" {
  description = "Runtime secret holding grafana_admin_password and the SES SMTP credentials."
  type        = string
}

variable "admin_email" {
  description = "Recipient of Grafana alert emails; also the verified SES sender."
  type        = string
}

variable "grafana_public_url" {
  description = "Grafana root URL used in links (the internal ALB name on port 3001)."
  type        = string
}

variable "image_tag" {
  description = "Bootstrap image tag. ci-monitoring.yml re-registers the task definition with immutable sha tags."
  type        = string
  default     = "latest"
}
