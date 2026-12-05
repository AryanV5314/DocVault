# Domain identity, DKIM, custom MAIL FROM and DMARC. Production access (leaving
# the SES sandbox) is a manual AWS request - see setup.md.
resource "aws_ses_domain_identity" "main" {
  count  = var.use_domain ? 1 : 0
  domain = var.hosted_zone_name
}

# No domain yet: verify one sender address instead. Click the link AWS emails.
resource "aws_ses_email_identity" "main" {
  count = var.use_domain ? 0 : 1
  email = var.ses_from
}

resource "aws_route53_record" "ses_verify" {
  count   = var.use_domain ? 1 : 0
  zone_id = var.zone_id
  name    = "_amazonses.${var.hosted_zone_name}"
  type    = "TXT"
  ttl     = 600
  records = [aws_ses_domain_identity.main[0].verification_token]
}

resource "aws_ses_domain_dkim" "main" {
  count  = var.use_domain ? 1 : 0
  domain = aws_ses_domain_identity.main[0].domain
}

resource "aws_route53_record" "ses_dkim" {
  count   = var.use_domain ? 3 : 0
  zone_id = var.zone_id
  name    = "${aws_ses_domain_dkim.main[0].dkim_tokens[count.index]}._domainkey.${var.hosted_zone_name}"
  type    = "CNAME"
  ttl     = 600
  records = ["${aws_ses_domain_dkim.main[0].dkim_tokens[count.index]}.dkim.amazonses.com"]
}

resource "aws_ses_domain_mail_from" "main" {
  count            = var.use_domain ? 1 : 0
  domain           = aws_ses_domain_identity.main[0].domain
  mail_from_domain = "bounce.${var.hosted_zone_name}"
}

resource "aws_route53_record" "mail_from_mx" {
  count   = var.use_domain ? 1 : 0
  zone_id = var.zone_id
  name    = aws_ses_domain_mail_from.main[0].mail_from_domain
  type    = "MX"
  ttl     = 600
  records = ["10 feedback-smtp.${var.region}.amazonses.com"]
}

resource "aws_route53_record" "mail_from_spf" {
  count   = var.use_domain ? 1 : 0
  zone_id = var.zone_id
  name    = aws_ses_domain_mail_from.main[0].mail_from_domain
  type    = "TXT"
  ttl     = 600
  records = ["v=spf1 include:amazonses.com ~all"]
}

resource "aws_route53_record" "dmarc" {
  count   = var.use_domain ? 1 : 0
  zone_id = var.zone_id
  name    = "_dmarc.${var.hosted_zone_name}"
  type    = "TXT"
  ttl     = 600
  records = ["v=DMARC1; p=quarantine; rua=mailto:${var.alarm_email}; adkim=s; aspf=s"]
}

# SMTP credentials (the services send on port 587 out through the NAT gateway).
resource "aws_iam_user" "ses" {
  name = "${var.name_prefix}-ses-smtp"
}

resource "aws_iam_user_policy" "ses" {
  user = aws_iam_user.ses.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["ses:SendRawEmail"]
      Resource = var.use_domain ? aws_ses_domain_identity.main[0].arn : aws_ses_email_identity.main[0].arn
      Condition = {
        StringLike = { "ses:FromAddress" = var.ses_from }
      }
    }]
  })
}

resource "aws_iam_access_key" "ses" {
  user = aws_iam_user.ses.name
}
