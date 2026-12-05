# The public entry point is ONE Amplify app (React build) that rewrites /api/*
# to the HTTP API. Website and API therefore share one origin: first-party
# cookies, no CORS, and no CloudFront distribution of our own to create or
# maintain. Amplify's managed domain already runs on CloudFront.
resource "aws_amplify_app" "web" {
  name     = "${var.name_prefix}-web"
  platform = "WEB"

  # /api/* is proxied by Amplify to the HTTP API, which forwards to the
  # internal ALB through the VPC link.
  custom_rule {
    source = "/api/<*>"
    target = "${var.api_endpoint}/api/<*>"
    status = "200"
  }

  custom_rule {
    source = "</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|mp4|webmanifest)$)([^.]+$)/>"
    target = "/index.html"
    status = "200"
  }
}

resource "aws_amplify_branch" "main" {
  app_id            = aws_amplify_app.web.id
  branch_name       = "main"
  stage             = "PRODUCTION"
  enable_auto_build = false
}

# Optional custom domain. Amplify provisions and manages the certificate itself
# (no ACM certificate and nothing in us-east-1), and because the hosted zone is
# in this account's Route 53 it also writes the validation and traffic records.
# Until then the site runs on https://main.<app id>.amplifyapp.com.
resource "aws_amplify_domain_association" "web" {
  count       = var.use_domain ? 1 : 0
  app_id      = aws_amplify_app.web.id
  domain_name = var.hosted_zone_name

  sub_domain {
    branch_name = aws_amplify_branch.main.branch_name
    # docvault.example.com -> "docvault"; the zone itself -> ""
    prefix = trimsuffix(trimsuffix(var.domain_name, var.hosted_zone_name), ".")
  }

  # The records are created automatically; do not block the apply while AWS
  # finishes issuing the certificate.
  wait_for_verification = false
}
