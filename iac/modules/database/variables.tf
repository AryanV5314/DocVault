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
variable "subnet_ids" {
  type = list(string)
}
variable "security_group_id" {
  type = string
}
