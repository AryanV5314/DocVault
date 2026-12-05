# ------------------------------------------------------------ internal ALB
# TLS inside the VPC needs a certificate, which needs a domain (DNS validation).
resource "aws_acm_certificate" "alb" {
  count             = var.use_domain ? 1 : 0
  domain_name       = var.alb_name
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "alb_cert" {
  for_each = var.use_domain ? { for o in aws_acm_certificate.alb[0].domain_validation_options : o.domain_name => o } : {}

  zone_id = var.zone_id
  name    = each.value.resource_record_name
  type    = each.value.resource_record_type
  ttl     = 60
  records = [each.value.resource_record_value]
}

resource "aws_acm_certificate_validation" "alb" {
  count                   = var.use_domain ? 1 : 0
  certificate_arn         = aws_acm_certificate.alb[0].arn
  validation_record_fqdns = [for r in aws_route53_record.alb_cert : r.fqdn]
}

resource "aws_lb" "internal" {
  name                       = "${var.name_prefix}-alb"
  internal                   = true
  load_balancer_type         = "application"
  security_groups            = [var.security_group_id]
  subnets                    = var.subnet_ids
  drop_invalid_header_fields = true
  enable_deletion_protection = var.enable_deletion_protection
  idle_timeout               = 60
}

resource "aws_lb_target_group" "svc" {
  for_each = var.lb_services

  name                 = "${var.project}-${var.environment}-${replace(each.key, "-service", "")}"
  port                 = 8000
  protocol             = "HTTP"
  target_type          = "ip"
  vpc_id               = var.vpc_id
  deregistration_delay = 30

  health_check {
    path                = "/healthz"
    matcher             = "200"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_lb_listener" "main" {
  load_balancer_arn = aws_lb.internal.arn
  port              = var.alb_port
  protocol          = var.use_domain ? "HTTPS" : "HTTP"
  ssl_policy        = var.use_domain ? "ELBSecurityPolicy-TLS13-1-2-2021-06" : null
  certificate_arn   = var.use_domain ? aws_acm_certificate_validation.alb[0].certificate_arn : null

  default_action {
    type = "fixed-response"

    fixed_response {
      content_type = "application/json"
      message_body = "{\"detail\":\"Forbidden\"}"
      status_code  = "403"
    }
  }
}

# API Gateway is the only public entry point and the ALB is internal, so the
# path rules are enough: traffic can only arrive from the VPC link's security
# group.
resource "aws_lb_listener_rule" "public" {
  for_each     = var.routes
  listener_arn = aws_lb_listener.main.arn
  priority     = 100 + index(keys(var.routes), each.key)

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.svc[each.value.service].arn
  }

  condition {
    path_pattern {
      values = each.value.paths
    }
  }
}
