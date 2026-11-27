output "app_id" {
  description = "Amplify app ID used by the CD workflow and AWS CLI."
  value       = aws_amplify_app.this.id
}

output "app_arn" {
  description = "ARN of the Amplify app."
  value       = aws_amplify_app.this.arn
}

output "branch_name" {
  description = "Branch that receives deployments."
  value       = aws_amplify_branch.this.branch_name
}

output "default_domain" {
  description = "Amplify-provided domain (for example d1234abcd.amplifyapp.com)."
  value       = aws_amplify_app.this.default_domain
}

output "branch_url" {
  description = "HTTPS URL of the deployed branch."
  value       = "https://${aws_amplify_branch.this.branch_name}.${aws_amplify_app.this.default_domain}"
}
