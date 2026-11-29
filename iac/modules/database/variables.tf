variable "name" {
  type = string
}
variable "database_name" {
  type = string
}
variable "database_user" {
  type = string
}
variable "database_password" {
  type      = string
  sensitive = true
}
variable "deletion_protection" {
  description = "Whether RDS deletion protection is enabled. Keep true except for an approved teardown."
  type        = bool
  default     = true
}
variable "subnet_ids" {
  type = list(string)
}
variable "security_group_id" {
  type = string
}
