variable "name" {
  description = "Resource name prefix (for example docvault-prod)."
  type        = string
}

variable "vpc_id" {
  description = "VPC that hosts the Redis cluster."
  type        = string
}

variable "subnet_ids" {
  description = "Private subnets for the Redis subnet group (different AZs)."
  type        = list(string)
}

variable "task_security_group_id" {
  description = "ECS task security group allowed to reach Redis on 6379."
  type        = string
}

variable "node_type" {
  description = "ElastiCache node type."
  type        = string
  default     = "cache.t4g.micro"
}

variable "node_count" {
  description = "Number of cache nodes; 2 enables Multi-AZ automatic failover."
  type        = number
  default     = 2

  validation {
    condition     = var.node_count >= 1 && var.node_count <= 6
    error_message = "node_count must be between 1 and 6."
  }
}

variable "alarm_actions" {
  description = "SNS topic ARNs that receive CloudWatch alarm notifications."
  type        = list(string)
  default     = []
}

variable "engine_version" {
  description = "Redis engine version."
  type        = string
  default     = "7.1"
}
