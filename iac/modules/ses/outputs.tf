output "smtp_username" {
  description = "SES SMTP username (the IAM access key ID)."
  value       = aws_iam_access_key.ses.id
}

output "smtp_password" {
  description = "SES SMTP password derived from the IAM secret access key."
  value       = aws_iam_access_key.ses.ses_smtp_password_v4
  sensitive   = true
}

output "identity_arn" {
  description = "ARN of the verified SES identity (domain or single address)."
  value       = var.use_domain ? aws_ses_domain_identity.main[0].arn : aws_ses_email_identity.main[0].arn
}
