output "service_name" {
  value = aws_ecs_service.monitoring.name
}

output "task_definition_family" {
  value = aws_ecs_task_definition.monitoring.family
}

output "grafana_target_group_arn" {
  value = aws_lb_target_group.grafana.arn
}
