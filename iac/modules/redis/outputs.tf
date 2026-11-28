output "primary_endpoint" {
  description = "Primary endpoint of the Redis replication group."
  value       = aws_elasticache_replication_group.main.primary_endpoint_address
}

output "port" {
  description = "Redis port."
  value       = aws_elasticache_replication_group.main.port
}

output "security_group_id" {
  description = "Security group that allows ECS tasks to reach Redis."
  value       = aws_security_group.redis.id
}

output "replication_group_id" {
  description = "ElastiCache replication group ID used by CloudWatch dashboards."
  value       = aws_elasticache_replication_group.main.replication_group_id
}

output "auth_token" {
  description = "Generated Redis AUTH token, stored in Secrets Manager."
  value       = random_password.redis.result
  sensitive   = true
}
