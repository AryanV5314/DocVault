output "alb_dns_name" {
  value = aws_lb.api.dns_name
}
output "alb_listener_arn" {
  value = aws_lb_listener.http.arn
}
output "alb_arn" {
  description = "Internal API load balancer, used to attach the monitoring listener."
  value       = aws_lb.api.arn
}
