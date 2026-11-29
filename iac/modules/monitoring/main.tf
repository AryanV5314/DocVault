data "aws_caller_identity" "current" {}

# The roles are created out of band by iac/iam/bootstrap.sh, never here.
data "aws_iam_role" "execution" {
  name = "${var.name}-ecs-execution"
}

locals {
  registry         = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com"
  prometheus_image = "${local.registry}/${var.ecr_repo_prefix}-prometheus:${var.image_tag}"
  grafana_image    = "${local.registry}/${var.ecr_repo_prefix}-grafana:${var.image_tag}"
}

# ---------------------------------------------------------------------------
# Grafana is the only UI in the monitoring stack. Prometheus is reachable only
# from Grafana inside the same task (127.0.0.1:9090), so it gets no listener.
# ---------------------------------------------------------------------------
resource "aws_lb_target_group" "grafana" {
  name                 = "${var.name}-grafana"
  port                 = 3000
  protocol             = "HTTP"
  target_type          = "ip"
  vpc_id               = var.vpc_id
  deregistration_delay = 15
  health_check {
    path                = "/api/health"
    matcher             = "200"
    interval            = 30
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
}

resource "aws_lb_listener" "grafana" {
  load_balancer_arn = var.alb_arn
  port              = 3001
  protocol          = "HTTP"
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.grafana.arn
  }
}

# Reached only through an SSM port-forward from the maintenance instance.
resource "aws_security_group_rule" "alb_grafana_from_maintenance" {
  type                     = "ingress"
  from_port                = 3001
  to_port                  = 3001
  protocol                 = "tcp"
  security_group_id        = var.alb_security_group_id
  source_security_group_id = var.maintenance_security_group_id
  description              = "Grafana through the SSM port-forward only"
}

resource "aws_security_group_rule" "maintenance_grafana_egress" {
  type                     = "egress"
  from_port                = 3001
  to_port                  = 3001
  protocol                 = "tcp"
  security_group_id        = var.maintenance_security_group_id
  source_security_group_id = var.alb_security_group_id
  description              = "SSM port-forward tunnel to the Grafana listener"
}

resource "aws_security_group_rule" "grafana_from_alb" {
  type                     = "ingress"
  from_port                = 3000
  to_port                  = 3000
  protocol                 = "tcp"
  security_group_id        = var.task_security_group_id
  source_security_group_id = var.alb_security_group_id
  description              = "Grafana UI from the internal ALB"
}

# Prometheus scrapes the four API tasks over the service-discovery names on
# port 8000, which the task security group already allows task-to-task.
resource "aws_ecs_task_definition" "monitoring" {
  family                   = "${var.name}-monitoring"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "1024"
  memory                   = "2048"
  execution_role_arn       = data.aws_iam_role.execution.arn

  # No logConfiguration: CloudWatch is deliberately not part of this stack.
  # The services expose /metrics, which Prometheus scrapes, and Grafana is the
  # only place those metrics are read.
  container_definitions = jsonencode([
    {
      name      = "prometheus"
      image     = local.prometheus_image
      essential = true
      portMappings = [{
        containerPort = 9090
        protocol      = "tcp"
      }]
    },
    {
      name      = "grafana"
      image     = local.grafana_image
      essential = true
      portMappings = [{
        containerPort = 3000
        protocol      = "tcp"
      }]
      dependsOn = [{
        containerName = "prometheus"
        condition     = "START"
      }]
      environment = [
        { name = "GF_SECURITY_ADMIN_USER", value = "admin" },
        { name = "GF_USERS_ALLOW_SIGN_UP", value = "false" },
        { name = "GF_AUTH_ANONYMOUS_ENABLED", value = "false" },
        { name = "GF_SERVER_HTTP_PORT", value = "3000" },
        { name = "GF_SERVER_ROOT_URL", value = var.grafana_public_url },
        # Grafana has no internet egress in this VPC; keep it from trying.
        { name = "GF_ANALYTICS_REPORTING_ENABLED", value = "false" },
        { name = "GF_ANALYTICS_CHECK_FOR_UPDATES", value = "false" },
        { name = "GF_NEWS_NEWS_FEED_ENABLED", value = "false" },
        { name = "GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH", value = "/etc/grafana/dashboards/docvault-overview.json" },
        # Email alerts use the same SES SMTP credentials as the application.
        { name = "GF_SMTP_ENABLED", value = "true" },
        { name = "GF_SMTP_HOST", value = "email-smtp.${var.region}.amazonaws.com:587" },
        { name = "GF_SMTP_FROM_ADDRESS", value = var.admin_email },
        { name = "GF_SMTP_FROM_NAME", value = "DocVault Monitoring" },
        { name = "GF_SMTP_STARTTLS_POLICY", value = "MandatoryStartTLS" },
        # Read by the provisioned email contact point ($GRAFANA_ALERT_EMAIL).
        { name = "GRAFANA_ALERT_EMAIL", value = var.admin_email },
      ]
      secrets = [
        {
          name      = "GF_SECURITY_ADMIN_PASSWORD"
          valueFrom = "${var.runtime_secret_arn}:grafana_admin_password::"
        },
        {
          name      = "GF_SMTP_USER"
          valueFrom = "${var.runtime_secret_arn}:ses_smtp_username::"
        },
        {
          name      = "GF_SMTP_PASSWORD"
          valueFrom = "${var.runtime_secret_arn}:ses_smtp_password::"
        },
      ]
    },
  ])
}

resource "aws_ecs_service" "monitoring" {
  name                               = "monitoring"
  cluster                            = var.name
  task_definition                    = aws_ecs_task_definition.monitoring.arn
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
    target_group_arn = aws_lb_target_group.grafana.arn
    container_name   = "grafana"
    container_port   = 3000
  }

  depends_on = [aws_lb_listener.grafana]

  lifecycle {
    # ci-monitoring.yml registers a revision pinned to the commit image tag.
    ignore_changes = [task_definition]
  }
}
