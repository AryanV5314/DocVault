data "aws_caller_identity" "current" {}

locals {
  name     = "${var.project_name}-${var.environment}"
  services = ["content-api", "admin-api", "user-api", "document-api"]
  path_patterns = {
    "content-api"  = ["/api/content/*"]
    "admin-api"    = ["/api/admin/*"]
    "user-api"     = ["/api/auth/*", "/api/vaults/*", "/api/onboarding/*", "/api/dashboard/*", "/api/security/*"]
    "document-api" = ["/api/documents/*"]

  }
  # Tokens are signed and verified with the same issuer inside one service, so
  # the admin console keeps its own issuer (matching docker-compose.yml).
  jwt_issuers = {
    "admin-api"    = "docvault-admin-api"
    "user-api"     = "docvault-user-api"
    "document-api" = "docvault-user-api"
  }
  common_environment = [
    {
      name = "APP_ENV", value = "production"
    },
    {
      name = "AWS_REGION", value = var.region
    },
    {
      name = "SERVICE_DISCOVERY_DOMAIN", value = "${local.name}.internal"
    },
    {
      name = "DATABASE_HOST", value = var.database_endpoint
    },
    {
      name = "DATABASE_PORT", value = "3306"
    },
    {
      name = "DATABASE_NAME", value = var.database_name
    },
    {
      name = "DATABASE_USER", value = var.database_user
    },
    {
      name = "REDIS_HOST", value = var.redis_host
    },
    {
      name = "REDIS_PORT", value = tostring(var.redis_port)
    },
    {
      name = "REDIS_TLS", value = "true"
    },
    {
      name = "REDIS_CACHE_TTL_SECONDS", value = "30"
    },
    {
      name = "CORS_ORIGINS", value = var.frontend_url
    },
    {
      name = "FRONTEND_BASE_URL", value = var.frontend_url
    },
    {
      name = "SESSION_COOKIE_SECURE", value = "true"
    },
    {
      name = "HSTS_ENABLED", value = "true"
    },
    {
      name = "STORAGE_BACKEND", value = "s3"
    },
    {
      name = "S3_BUCKET", value = var.document_bucket
    },
    {
      name = "S3_REGION", value = var.region
    },
    {
      name = "EXPIRY_REMINDERS_ENABLED", value = "true"
    },
    {
      name = "MAX_UPLOAD_MB", value = "8"
    },
    {
      name = "EMAIL_PROVIDER", value = "ses"
    },
    {
      name = "SMTP_HOST", value = "email-smtp.${var.region}.amazonaws.com"
    },
    {
      name = "SMTP_PORT", value = "587"
    },
    {
      name = "SMTP_USE_TLS", value = "true"
    },
    {
      name = "SMTP_FROM_EMAIL", value = var.admin_email
    },
    {
      name = "SMTP_FROM_NAME", value = "DocVault"
    },
    {
      name = "SMTP_USE_SSL", value = "false"
    },
    {
      name = "SUPPORT_EMAIL", value = "support@docvault.app"
    },
    # --- auth, OTP and cookie knobs (same defaults as .env.example) --------
    {
      name = "ACCESS_TOKEN_TTL_MINUTES", value = "120"
    },
    {
      name = "SESSION_COOKIE_NAME", value = "dv_session"
    },
    # The site is hosted on Amplify and calls the API Gateway URL, so every
    # request is cross-site. SameSite=Lax would make browsers drop the login
    # cookie; None + Secure is required for the cookie to be stored and sent.
    {
      name = "SESSION_COOKIE_SAMESITE", value = "none"
    },
    {
      name = "REQUIRE_CSRF_HEADER", value = "true"
    },
    {
      name = "OTP_TTL_SECONDS", value = "60"
    },
    {
      name = "OTP_MAX_ATTEMPTS", value = "5"
    },
    {
      name = "PASSWORD_RESET_TTL_MINUTES", value = "30"
    },
    {
      name = "CAPTCHA_TTL_SECONDS", value = "300"
    },
    {
      name = "LOGIN_OTP_REQUIRED", value = "true"
    },
    {
      name = "MAX_LOGIN_ATTEMPTS", value = "5"
    },
    {
      name = "LOGIN_LOCKOUT_MINUTES", value = "15"
    },
    {
      name = "CONTENT_LOCALE", value = "en"
    },
    # --- document storage and reminders ------------------------------------
    {
      name = "DOCUMENT_VERSIONING_ENABLED", value = "true"
    },
    {
      name = "SHARE_ACCESS_TOKEN_MINUTES", value = "120"
    },
    {
      name = "REMINDER_CHECK_SECONDS", value = "3600"
    },
  ]
  common_secrets = [
    {
      name = "DATABASE_PASSWORD", valueFrom = "${var.runtime_secret_arn}:database_password::"
    },
    {
      name = "JWT_SECRET", valueFrom = "${var.runtime_secret_arn}:jwt_secret::"
    },
    {
      name = "ADMIN_API_KEY", valueFrom = "${var.runtime_secret_arn}:admin_api_key::"
    },
    {
      name = "ADMIN_EMAIL", valueFrom = "${var.runtime_secret_arn}:admin_email::"
    },
    {
      name = "ADMIN_PASSWORD", valueFrom = "${var.runtime_secret_arn}:admin_password::"
    },
    {
      name = "DOCUMENT_ENCRYPTION_KEY", valueFrom = "${var.runtime_secret_arn}:document_encryption_key::"
    },
    {
      name = "SMTP_USERNAME", valueFrom = "${var.runtime_secret_arn}:ses_smtp_username::"
    },
    {
      name = "SMTP_PASSWORD", valueFrom = "${var.runtime_secret_arn}:ses_smtp_password::"
    },
    {
      name = "REDIS_PASSWORD", valueFrom = "${var.runtime_secret_arn}:redis_password::"
    },
  ]
}

resource "aws_service_discovery_private_dns_namespace" "main" {
  name = "${local.name}.internal"
  vpc  = var.vpc_id
}
resource "aws_service_discovery_service" "service" {
  for_each = toset(local.services)
  name     = each.key
  dns_config {
    namespace_id = aws_service_discovery_private_dns_namespace.main.id
    dns_records {
      ttl  = 10
      type = "A"
    }
    routing_policy = "MULTIVALUE"

  }
}

resource "aws_ecs_cluster" "main" {
  name = local.name
  tags = {
    Name = local.name
  }
}

# IAM is not managed here. The stack's roles already exist in the account (see
# iac/iam/bootstrap.sh), and creating them again failed with EntityAlreadyExists.
# Terraform only reads them by name. Their permissions must match what the task
# definitions below expect: the execution role needs
# AmazonECSTaskExecutionRolePolicy plus secretsmanager:GetSecretValue on the
# runtime secret, and each task role needs the access its service uses.
data "aws_iam_role" "execution" {
  name = "${local.name}-ecs-execution"
}
data "aws_iam_role" "task" {
  for_each = toset(local.services)
  name     = "${local.name}-${each.key}-task"
}

resource "aws_lb" "api" {
  name               = "${local.name}-api"
  internal           = true
  load_balancer_type = "application"
  subnets            = var.private_subnet_ids
  security_groups    = [var.alb_security_group_id]
  tags = {
    Name = "${local.name}-api"
  }
}
resource "aws_lb_target_group" "service" {
  for_each    = toset(local.services)
  name        = "${local.name}-${each.key}"
  port        = 8000
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = var.vpc_id
  health_check {
    path                = "/health"
    matcher             = "200-399"
    interval            = 30
    healthy_threshold   = 2
    unhealthy_threshold = 3

  }
}
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.api.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      message_body = "Not found"
      status_code  = "404"
    }

  }
}
resource "aws_lb_listener_rule" "service" {
  for_each     = toset(local.services)
  listener_arn = aws_lb_listener.http.arn
  priority     = index(local.services, each.key) + 10
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.service[each.key].arn
  }
  condition {
    path_pattern {
      values = local.path_patterns[each.key]
    }
  }
}

# ---------------------------------------------------------------------------
# Private admin console
#
# The React admin app is pulled from the `admin-frontend` ECR image and served
# by nginx on port 80. It gets its own listener on port 8080 so it never shares
# the API Gateway path and can never be reached from the internet. The SPA
# calls `/api/admin/*` on its own origin, so that path is forwarded from the
# same listener to the existing admin-api target group (also required by the
# image's `connect-src 'self'` CSP).
# ---------------------------------------------------------------------------
resource "aws_lb_target_group" "admin_ui" {
  name                 = "${local.name}-admin-ui"
  port                 = 80
  protocol             = "HTTP"
  target_type          = "ip"
  vpc_id               = var.vpc_id
  deregistration_delay = 15
  health_check {
    path                = "/healthz"
    matcher             = "200"
    interval            = 30
    healthy_threshold   = 2
    unhealthy_threshold = 3

  }
}
resource "aws_lb_listener" "admin_console" {
  load_balancer_arn = aws_lb.api.arn
  port              = 8080
  protocol          = "HTTP"
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.admin_ui.arn
  }
}
resource "aws_lb_listener_rule" "admin_console_api" {
  listener_arn = aws_lb_listener.admin_console.arn
  priority     = 10
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.service["admin-api"].arn
  }
  condition {
    path_pattern {
      values = ["/api/admin/*"]
    }
  }
}
resource "aws_ecs_task_definition" "admin_ui" {
  family                   = "${local.name}-admin-ui"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = data.aws_iam_role.execution.arn
  container_definitions = jsonencode([{
    name      = "admin-ui"
    image     = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/${var.ecr_repo_prefix}-admin-frontend:latest"
    essential = true
    portMappings = [{
      containerPort = 80, protocol = "tcp"
    }]

    healthCheck = {
      command     = ["CMD-SHELL", "wget -qO- http://127.0.0.1/healthz || exit 1"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 15

    }

  }])
}
resource "aws_ecs_service" "admin_ui" {
  name                               = "admin-ui"
  cluster                            = aws_ecs_cluster.main.id
  task_definition                    = aws_ecs_task_definition.admin_ui.arn
  desired_count                      = 1
  launch_type                        = "FARGATE"
  platform_version                   = "LATEST"
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200
  health_check_grace_period_seconds  = 60
  network_configuration {
    subnets          = var.private_subnet_ids
    security_groups  = [var.task_security_group_id]
    assign_public_ip = false

  }
  load_balancer {
    target_group_arn = aws_lb_target_group.admin_ui.arn
    container_name   = "admin-ui"
    container_port   = 80

  }
  depends_on = [aws_lb_listener.admin_console]
  lifecycle {
    # CI registers a revision pinned to the commit image, so Terraform must not
    # reset the service to the bootstrap `:latest` revision on the next apply.
    ignore_changes = [task_definition]
  }
}

resource "aws_ecs_task_definition" "service" {
  for_each                 = toset(local.services)
  family                   = "${local.name}-${each.key}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = data.aws_iam_role.execution.arn
  task_role_arn            = data.aws_iam_role.task[each.key].arn
  container_definitions = jsonencode([{
    name      = each.key
    image     = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/${var.ecr_repo_prefix}-${each.key}:latest"
    essential = true
    portMappings = [{
      containerPort = 8000, protocol = "tcp"
    }]
    environment = concat(local.common_environment, contains(keys(local.jwt_issuers), each.key) ? [{
      name = "JWT_ISSUER", value = local.jwt_issuers[each.key]
    }] : [])
    secrets = local.common_secrets
    healthCheck = {
      command     = ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 30

    }

  }])
}
resource "aws_ecs_service" "service" {
  for_each                           = toset(local.services)
  name                               = each.key
  cluster                            = aws_ecs_cluster.main.id
  task_definition                    = aws_ecs_task_definition.service[each.key].arn
  desired_count                      = var.task_minimum
  launch_type                        = "FARGATE"
  platform_version                   = "LATEST"
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200
  health_check_grace_period_seconds  = 60

  # Rollbacks are owned by the CI deploy job (and rollback-api.yml), not by
  # Terraform: the service ignores task_definition drift, so a Terraform-side
  # circuit-breaker rollback fought the CI-pinned revision.
  network_configuration {
    subnets          = var.private_subnet_ids
    security_groups  = [var.task_security_group_id]
    assign_public_ip = false

  }
  load_balancer {
    target_group_arn = aws_lb_target_group.service[each.key].arn
    container_name   = each.key
    container_port   = 8000

  }
  service_registries {
    registry_arn = aws_service_discovery_service.service[each.key].arn
  }
  depends_on = [aws_lb_listener_rule.service]
  lifecycle {
    # Autoscaling owns desired_count. Task definitions are rolled out by the CI
    # pipeline with an immutable image tag, so Terraform must not reset the
    # service to the bootstrap `:latest` revision on the next apply.
    ignore_changes = [desired_count, task_definition]
  }
}
resource "aws_appautoscaling_target" "service" {
  for_each           = toset(local.services)
  min_capacity       = var.task_minimum
  max_capacity       = var.task_maximum
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.service[each.key].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}
resource "aws_appautoscaling_policy" "cpu" {
  for_each           = toset(local.services)
  name               = "${local.name}-${each.key}-cpu"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.service[each.key].resource_id
  scalable_dimension = aws_appautoscaling_target.service[each.key].scalable_dimension
  service_namespace  = aws_appautoscaling_target.service[each.key].service_namespace
  target_tracking_scaling_policy_configuration {
    target_value = 60
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
    scale_in_cooldown  = 180
    scale_out_cooldown = 60

  }
}
