variable "project_name" {
  type = string
}
variable "environment" {
  type = string
}
variable "region" {
  type = string
}
variable "ecr_repo_prefix" {
  type = string
}
variable "frontend_url" {
  type = string
}
variable "admin_email" {
  type = string
}
variable "database_name" {
  type = string
}
variable "database_user" {
  type = string
}
variable "database_endpoint" {
  type = string
}
variable "database_identifier" {
  type = string
}
variable "redis_host" {
  type = string
}
variable "redis_port" {
  type = number
}
variable "document_bucket" {
  type = string
}
variable "document_bucket_arn" {
  type = string
}
variable "runtime_secret_arn" {
  type = string
}
variable "vpc_id" {
  type = string
}
variable "private_subnet_ids" {
  type = list(string)
}
variable "alb_security_group_id" {
  type = string
}
variable "task_security_group_id" {
  type = string
}
variable "task_minimum" {
  type = number
}
variable "task_maximum" {
  type = number
}
variable "redis_replication_group_id" {
  description = "ElastiCache replication group used by the Redis dashboard widgets."
  type        = string
}
variable "alarm_actions" {
  description = "SNS topic ARNs that receive CloudWatch alarm notifications."
  type        = list(string)
  default     = []
}
