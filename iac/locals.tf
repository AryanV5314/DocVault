locals {
  prefix    = "${var.project}-${var.environment}"
  acct      = data.aws_caller_identity.me.account_id
  partition = data.aws_partition.p.partition

  # Name of the ECS cluster. It is deterministic, so staged modules (alarms)
  # can reference it before the compute module exists.
  cluster_name = "${local.prefix}-cluster"

  tags = merge(
    {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
    },
    var.extra_tags,
  )

  # ALB path routing (mirrors the nginx gateway used in docker compose).
  # Chunks hold <=4 paths because an ALB rule allows 5 match values and one is
  # used for the origin-verification header.
  routes = {
    "user-a"   = { service = "user-service", paths = ["/api/auth*", "/api/contact*", "/api/vaults*", "/api/onboarding*"] }
    "user-b"   = { service = "user-service", paths = ["/api/dashboard*", "/api/security*", "/api/notifications*"] }
    "document" = { service = "document-service", paths = ["/api/documents*", "/api/shares*", "/api/teams*", "/api/public*"] }
    # Account deletion and its password check are served by document-service;
    # without this rule the browser reaches the ALB and gets 403.
    "document-b" = { service = "document-service", paths = ["/api/account*"] }
    "content"    = { service = "content-service", paths = ["/api/content*"] }
  }
  public_paths = flatten([for k, r in local.routes : r.paths])

  discovery_names = {
    "user-service"     = "user-api"
    "document-service" = "document-api"
    "content-service"  = "content-api"
    "admin-service"    = "admin-api"
    "admin-web"        = "admin-web"
    "grafana"          = "grafana"
  }

  # Services behind the internal ALB. admin-service is deliberately NOT here: it
  # is private and only reached by the admin-web container over Cloud Map DNS.
  lb_services = { for k, v in var.services : k => v if k != "admin-service" }

  namespace = "${var.project}-prod.internal"

  # ---- private admin tier (no load balancer, no public address) --------------
  tunnel_port = 8443
  tools = {
    "admin-web" = { cpu = 256, memory = 512, port = 80 }
    "grafana"   = { cpu = 512, memory = 1024, port = 3000 }
  }

  # ---- custom domain on/off ------------------------------------------------
  use_domain = var.domain_name != "" && var.hosted_zone_name != ""
  zone_id    = local.use_domain ? data.aws_route53_zone.main[0].zone_id : null

  # Port of the internal ALB listener. HTTPS needs an ACM certificate, and ACM
  # can only validate one with a domain, so without a domain the VPC Link talks
  # plain HTTP to the ALB (traffic never leaves AWS's private network).
  alb_port = local.use_domain ? 443 : 80
  alb_name = local.use_domain ? "internal-alb.${var.domain_name}" : ""

  # Mail sender: an address on the verified domain, or one verified address.
  ses_from = local.use_domain ? "${var.ses_from_local_part}@${var.hosted_zone_name}" : (var.ses_from_email != "" ? var.ses_from_email : var.admin_email)
}

# Domain is all-or-nothing: a half-configured domain would produce broken
# certificates and URLs.
resource "terraform_data" "domain_guard" {
  lifecycle {
    precondition {
      condition = (
        (var.domain_name == "" && var.hosted_zone_name == "") ||
        (var.domain_name != "" && var.hosted_zone_name != "")
      )
      error_message = "Set domain_name and hosted_zone_name together, or leave both empty."
    }
    precondition {
      condition = !local.use_domain || (
        var.domain_name == var.hosted_zone_name ||
        endswith(var.domain_name, ".${var.hosted_zone_name}")
      )
      error_message = "domain_name must be the hosted zone itself or a subdomain of it (e.g. docvault.example.com in example.com)."
    }
  }
}
