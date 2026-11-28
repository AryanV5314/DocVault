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

resource "aws_cloudwatch_log_group" "service" {
  for_each          = toset(local.services)
  name              = "/ecs/${local.name}/${each.key}"
  retention_in_days = 30
}
resource "aws_cloudwatch_log_group" "admin_ui" {
  name              = "/ecs/${local.name}/admin-ui"
  retention_in_days = 30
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
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
  tags = {
    Name = local.name
  }
}
resource "aws_iam_role" "execution" {
  name = "${local.name}-ecs-execution"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow", Principal = {
        Service = "ecs-tasks.amazonaws.com"
      }, Action = "sts:AssumeRole"
    }]

  })
}
resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
resource "aws_iam_role_policy" "execution_secrets" {
  name = "read-runtime-secrets"
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = [var.runtime_secret_arn]
    }]

  })
}
resource "aws_iam_role" "task" {
  for_each           = toset(local.services)
  name               = "${local.name}-${each.key}-task"
  assume_role_policy = aws_iam_role.execution.assume_role_policy
}
resource "aws_iam_role_policy" "document_storage" {
  role = aws_iam_role.task["document-api"].id
  name = "document-bucket-access"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow", Action = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:GetObjectVersion", "s3:PutObjectTagging"], Resource = ["${var.document_bucket_arn}/*"]
      },
      {
        Effect = "Allow", Action = ["s3:ListBucket", "s3:GetBucketVersioning", "s3:PutBucketVersioning"], Resource = [var.document_bucket_arn]
      },
    ]

  })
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
  execution_role_arn       = aws_iam_role.execution.arn
  container_definitions = jsonencode([{
    name      = "admin-ui"
    image     = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/${var.ecr_repo_prefix}-admin-frontend:latest"
    essential = true
    portMappings = [{
      containerPort = 80, protocol = "tcp"
    }]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.admin_ui.name
        "awslogs-region"        = var.region
        "awslogs-stream-prefix" = "ecs"

      }

    }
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
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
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
  depends_on = [aws_lb_listener.admin_console, aws_iam_role_policy_attachment.execution]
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
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task[each.key].arn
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
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.service[each.key].name
        "awslogs-region"        = var.region
        "awslogs-stream-prefix" = "ecs"

      }

    }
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

  # Stop a bad rollout and bring the previous task definition back instead of
  # waiting for every task to fail. CI also rolls back explicitly.
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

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
  depends_on = [aws_lb_listener_rule.service, aws_iam_role_policy_attachment.execution]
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

resource "aws_cloudwatch_metric_alarm" "database_cpu" {
  alarm_name          = "${local.name}-database-cpu"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 80
  alarm_description   = "MySQL CPU above 80% for 15 minutes"
  alarm_actions       = var.alarm_actions
  treat_missing_data  = "notBreaching"
  dimensions = {
    DBInstanceIdentifier = var.database_identifier
  }
}

resource "aws_cloudwatch_metric_alarm" "database_storage" {
  alarm_name          = "${local.name}-database-storage"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 1
  metric_name         = "FreeStorageSpace"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 5368709120
  alarm_description   = "MySQL has less than 5 GB of free storage"
  alarm_actions       = var.alarm_actions
  treat_missing_data  = "notBreaching"
  dimensions = {
    DBInstanceIdentifier = var.database_identifier
  }
}

resource "aws_cloudwatch_metric_alarm" "api_5xx" {
  alarm_name          = "${local.name}-api-5xx"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "HTTPCode_ELB_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = 300
  statistic           = "Sum"
  threshold           = 10
  alarm_description   = "The API load balancer returned more than 10 5xx responses"
  alarm_actions       = var.alarm_actions
  treat_missing_data  = "notBreaching"
  dimensions = {
    LoadBalancer = aws_lb.api.arn_suffix
  }
}

resource "aws_cloudwatch_metric_alarm" "target_5xx" {
  alarm_name          = "${local.name}-target-5xx"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = 300
  statistic           = "Sum"
  threshold           = 10
  alarm_description   = "The API tasks returned more than 10 5xx responses"
  alarm_actions       = var.alarm_actions
  treat_missing_data  = "notBreaching"
  dimensions = {
    LoadBalancer = aws_lb.api.arn_suffix
  }
}

resource "aws_cloudwatch_metric_alarm" "unhealthy_hosts" {
  for_each            = toset(local.services)
  alarm_name          = "${local.name}-${each.key}-unhealthy"
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "UnHealthyHostCount"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  statistic           = "Maximum"
  threshold           = 1
  alarm_description   = "${each.key} has an unhealthy target in the load balancer"
  alarm_actions       = var.alarm_actions
  treat_missing_data  = "notBreaching"
  dimensions = {
    LoadBalancer = aws_lb.api.arn_suffix
    TargetGroup  = aws_lb_target_group.service[each.key].arn_suffix
  }
}

resource "aws_cloudwatch_metric_alarm" "admin_console_unhealthy" {
  alarm_name          = "${local.name}-admin-console-unhealthy"
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "UnHealthyHostCount"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  statistic           = "Maximum"
  threshold           = 1
  alarm_description   = "The private admin console has an unhealthy target"
  alarm_actions       = var.alarm_actions
  treat_missing_data  = "notBreaching"
  dimensions = {
    LoadBalancer = aws_lb.api.arn_suffix
    TargetGroup  = aws_lb_target_group.admin_ui.arn_suffix
  }
}

# One dashboard for the whole stack. Container Insights is already enabled on
# the cluster, so these metrics exist without any sidecar or agent.
resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${local.name}-overview"
  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6
        properties = {
          title  = "ECS CPU / memory by service"
          region = var.region
          view   = "timeSeries"
          metrics = [
            for service in concat(local.services, ["admin-ui"]) : [
              "ECS/ContainerInsights", "CpuUtilized", "ClusterName", local.name, "ServiceName", service, { label = "${service} CPU" }
            ]
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 0
        width  = 12
        height = 6
        properties = {
          title  = "API load balancer"
          region = var.region
          view   = "timeSeries"
          metrics = [
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", aws_lb.api.arn_suffix, { stat = "Sum" }],
            ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", aws_lb.api.arn_suffix, { stat = "Sum", color = "#d62728" }],
            ["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", aws_lb.api.arn_suffix, { stat = "Average" }],
          ]
          yAxis = { left = { min = 0 } }
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "MySQL"
          region = var.region
          view   = "timeSeries"
          metrics = [
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", var.database_identifier],
            ["AWS/RDS", "DatabaseConnections", "DBInstanceIdentifier", var.database_identifier],
            ["AWS/RDS", "FreeStorageSpace", "DBInstanceIdentifier", var.database_identifier, { stat = "Average" }],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "Redis cache"
          region = var.region
          view   = "timeSeries"
          metrics = [
            ["AWS/ElastiCache", "EngineCPUUtilization", "ReplicationGroupId", var.redis_replication_group_id],
            ["AWS/ElastiCache", "DatabaseMemoryUsagePercentage", "ReplicationGroupId", var.redis_replication_group_id],
            ["AWS/ElastiCache", "CurrConnections", "ReplicationGroupId", var.redis_replication_group_id],
          ]
        }
      },
    ]
  })
}
