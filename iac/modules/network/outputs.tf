output "vpc_id" {
  value = aws_vpc.main.id
}
output "private_subnet_ids" {
  value = aws_subnet.private[*].id
}
output "database_subnet_ids" {
  value = aws_subnet.database[*].id
}
output "database_security_group_id" {
  value = aws_security_group.database.id
}
output "task_security_group_id" {
  value = aws_security_group.tasks.id
}
output "alb_security_group_id" {
  value = aws_security_group.alb.id
}
output "vpc_link_security_group_id" {
  value = aws_security_group.vpc_link.id
}
output "maintenance_instance_id" {
  value = aws_instance.maintenance.id
}
output "maintenance_security_group_id" {
  value = aws_security_group.maintenance.id
}
