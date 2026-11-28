variable "name" { type = string }
variable "database_password" {
  type      = string
  sensitive = true
}
variable "jwt_secret" {
  type      = string
  sensitive = true
}
variable "admin_api_key" {
  type      = string
  sensitive = true
}
variable "admin_email" { type = string }
variable "admin_password" {
  type      = string
  sensitive = true
}
variable "document_encryption_key" {
  type      = string
  sensitive = true
}
variable "ses_smtp_username" {
  type      = string
  sensitive = true
}
variable "ses_smtp_password" {
  type      = string
  sensitive = true
}
variable "redis_password" {
  description = "Generated ElastiCache AUTH token injected into every service."
  type        = string
  sensitive   = true
}
