output "endpoint" {
  value = aws_db_instance.mysql.address
}
output "identifier" {
  value = aws_db_instance.mysql.id
}
