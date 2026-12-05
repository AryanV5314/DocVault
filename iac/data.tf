data "aws_caller_identity" "me" {}

data "aws_partition" "p" {}

data "aws_route53_zone" "main" {
  count        = local.use_domain ? 1 : 0
  name         = var.hosted_zone_name
  private_zone = false
}
