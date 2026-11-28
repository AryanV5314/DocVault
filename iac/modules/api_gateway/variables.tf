variable "name" { type = string }
variable "frontend_url" { type = string }
variable "private_subnet_ids" { type = list(string) }
variable "vpc_link_security_group_id" { type = string }
variable "alb_listener_arn" { type = string }
