output "repository_arn" {
  description = "ARN of the Amazon ECR repository."
  value       = aws_ecr_repository.this.arn
}

output "repository_url" {
  description = "URI of the Amazon ECR repository used by docker tag/push."
  value       = aws_ecr_repository.this.repository_url
}

output "repository_name" {
  description = "Name of the Amazon ECR repository."
  value       = aws_ecr_repository.this.name
}

output "registry_id" {
  description = "AWS account ID hosting the ECR registry."
  value       = aws_ecr_repository.this.registry_id
}
