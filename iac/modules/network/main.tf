data "aws_availability_zones" "available" {
  state = "available"
}
data "aws_ami" "amazon_linux" {
  most_recent = true
  owners      = ["amazon"]
  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

locals {
  azs            = slice(data.aws_availability_zones.available.names, 0, 2)
  cidr           = "10.40.0.0/16"
  private_cidrs  = ["10.40.10.0/24", "10.40.11.0/24"]
  database_cidrs = ["10.40.20.0/24", "10.40.21.0/24"]
}

resource "aws_vpc" "main" {
  cidr_block           = local.cidr
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags = {
    Name = var.name
  }
}
resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  availability_zone = local.azs[count.index]
  cidr_block        = local.private_cidrs[count.index]
  tags = {
    Name = "${var.name}-private-${count.index + 1}"
  }
}
resource "aws_subnet" "database" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  availability_zone = local.azs[count.index]
  cidr_block        = local.database_cidrs[count.index]
  tags = {
    Name = "${var.name}-database-${count.index + 1}"
  }
}
resource "aws_route_table" "private" {
  count  = 2
  vpc_id = aws_vpc.main.id
}
resource "aws_route_table_association" "private" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}
resource "aws_route_table" "database" {
  vpc_id = aws_vpc.main.id
}
resource "aws_route_table_association" "database" {
  count          = 2
  subnet_id      = aws_subnet.database[count.index].id
  route_table_id = aws_route_table.database.id
}

# Private AWS access without a NAT gateway.
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.aws_region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = aws_route_table.private[*].id
}
resource "aws_security_group" "endpoints" {
  name   = "${var.name}-endpoints"
  vpc_id = aws_vpc.main.id
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = [local.cidr]
  }
  ingress {
    from_port   = 587
    to_port     = 587
    protocol    = "tcp"
    cidr_blocks = [local.cidr]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = [local.cidr]
  }
}
resource "aws_vpc_endpoint" "interface" {
  for_each            = toset(["ecr.api", "ecr.dkr", "logs", "secretsmanager", "email-smtp", "ssm", "ec2messages", "ssmmessages"])
  vpc_id              = aws_vpc.main.id
  service_name        = "com.amazonaws.${var.aws_region}.${each.key}"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = aws_subnet.private[*].id
  security_group_ids  = [aws_security_group.endpoints.id]
  private_dns_enabled = true
}

resource "aws_security_group" "alb" {
  name   = "${var.name}-alb"
  vpc_id = aws_vpc.main.id
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = [local.cidr]
  }
}
resource "aws_security_group" "tasks" {
  name   = "${var.name}-tasks"
  vpc_id = aws_vpc.main.id
}

# Keep every rule for the ECS task security group in standalone resources.
# Mixing inline rules with aws_security_group_rule resources makes Terraform
# reconcile the inline rules as the complete rule set and remove required
# standalone rules such as S3 gateway endpoint access. Fargate needs S3 HTTPS
# to download image layers from ECR when tasks launch in private subnets.
resource "aws_security_group_rule" "task_alb_api_ingress" {
  type                     = "ingress"
  from_port                = 8000
  to_port                  = 8000
  protocol                 = "tcp"
  security_group_id        = aws_security_group.tasks.id
  source_security_group_id = aws_security_group.alb.id
  description              = "API services from the internal ALB"
}
resource "aws_security_group_rule" "task_https_egress" {
  type              = "egress"
  from_port         = 443
  to_port           = 443
  protocol          = "tcp"
  security_group_id = aws_security_group.tasks.id
  cidr_blocks       = [local.cidr]
  description       = "HTTPS to private AWS interface endpoints"
}
resource "aws_security_group_rule" "task_smtp_egress" {
  type              = "egress"
  from_port         = 587
  to_port           = 587
  protocol          = "tcp"
  security_group_id = aws_security_group.tasks.id
  cidr_blocks       = [local.cidr]
  description       = "SMTP submission through the SES interface endpoint"
}
data "aws_prefix_list" "s3" {
  name = "com.amazonaws.${var.aws_region}.s3"
}
resource "aws_security_group_rule" "task_s3_https" {
  type              = "egress"
  from_port         = 443
  to_port           = 443
  protocol          = "tcp"
  security_group_id = aws_security_group.tasks.id
  prefix_list_ids   = [data.aws_prefix_list.s3.id]
  description       = "HTTPS to S3 through the gateway endpoint"
}
# DNS to the Route 53 Resolver inside the VPC. Without this the tasks cannot
# resolve the ECR, Secrets Manager, CloudWatch or SES endpoint names, so image
# pulls and secret injection fail before the app starts.
resource "aws_security_group_rule" "task_dns_udp" {
  type              = "egress"
  from_port         = 53
  to_port           = 53
  protocol          = "udp"
  security_group_id = aws_security_group.tasks.id
  cidr_blocks       = [local.cidr]
  description       = "DNS to the VPC resolver"
}
resource "aws_security_group_rule" "task_dns_tcp" {
  type              = "egress"
  from_port         = 53
  to_port           = 53
  protocol          = "tcp"
  security_group_id = aws_security_group.tasks.id
  cidr_blocks       = [local.cidr]
  description       = "DNS over TCP to the VPC resolver"
}
resource "aws_security_group_rule" "maintenance_dns" {
  type              = "egress"
  from_port         = 53
  to_port           = 53
  protocol          = "udp"
  security_group_id = aws_security_group.maintenance.id
  cidr_blocks       = [local.cidr]
  description       = "DNS to the VPC resolver for SSM"
}

resource "aws_security_group_rule" "task_interservice_ingress" {
  type                     = "ingress"
  from_port                = 8000
  to_port                  = 8000
  protocol                 = "tcp"
  security_group_id        = aws_security_group.tasks.id
  source_security_group_id = aws_security_group.tasks.id
}
resource "aws_security_group_rule" "task_interservice_egress" {
  type                     = "egress"
  from_port                = 8000
  to_port                  = 8000
  protocol                 = "tcp"
  security_group_id        = aws_security_group.tasks.id
  source_security_group_id = aws_security_group.tasks.id
}
resource "aws_security_group" "database" {
  name   = "${var.name}-database"
  vpc_id = aws_vpc.main.id
}
resource "aws_security_group_rule" "task_database_out" {
  type                     = "egress"
  from_port                = 3306
  to_port                  = 3306
  protocol                 = "tcp"
  security_group_id        = aws_security_group.tasks.id
  source_security_group_id = aws_security_group.database.id
}
resource "aws_security_group_rule" "task_database_in" {
  type                     = "ingress"
  from_port                = 3306
  to_port                  = 3306
  protocol                 = "tcp"
  security_group_id        = aws_security_group.database.id
  source_security_group_id = aws_security_group.tasks.id
}

resource "aws_security_group" "maintenance" {
  name   = "${var.name}-maintenance"
  vpc_id = aws_vpc.main.id
  egress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = [local.cidr]
  }
}
resource "aws_security_group_rule" "maintenance_database_out" {
  type                     = "egress"
  from_port                = 3306
  to_port                  = 3306
  protocol                 = "tcp"
  security_group_id        = aws_security_group.maintenance.id
  source_security_group_id = aws_security_group.database.id
}
resource "aws_security_group_rule" "maintenance_database_in" {
  type                     = "ingress"
  from_port                = 3306
  to_port                  = 3306
  protocol                 = "tcp"
  security_group_id        = aws_security_group.database.id
  source_security_group_id = aws_security_group.maintenance.id
}
resource "aws_security_group" "vpc_link" {
  name   = "${var.name}-vpc-link"
  vpc_id = aws_vpc.main.id
  egress {
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }
}
resource "aws_security_group_rule" "alb_vpc_link" {
  type                     = "ingress"
  from_port                = 80
  to_port                  = 80
  protocol                 = "tcp"
  security_group_id        = aws_security_group.alb.id
  source_security_group_id = aws_security_group.vpc_link.id
}

# The admin console listens on the internal ALB only (port 8080). Nothing
# forwards this port: API Gateway uses the listener on port 80 and Amplify
# never sees the ALB. The only path in is an SSM port-forwarding session
# through the maintenance instance.
resource "aws_security_group_rule" "alb_admin_console" {
  type                     = "ingress"
  from_port                = 8080
  to_port                  = 8080
  protocol                 = "tcp"
  security_group_id        = aws_security_group.alb.id
  source_security_group_id = aws_security_group.maintenance.id
  description              = "Private admin console, reachable only through SSM"
}
resource "aws_security_group_rule" "maintenance_alb_console_out" {
  type                     = "egress"
  from_port                = 8080
  to_port                  = 8080
  protocol                 = "tcp"
  security_group_id        = aws_security_group.maintenance.id
  source_security_group_id = aws_security_group.alb.id
  description              = "SSM port-forward tunnel to the admin console listener"
}
resource "aws_security_group_rule" "task_admin_console_ingress" {
  type                     = "ingress"
  from_port                = 80
  to_port                  = 80
  protocol                 = "tcp"
  security_group_id        = aws_security_group.tasks.id
  source_security_group_id = aws_security_group.alb.id
  description              = "Admin console static files served by nginx on port 80"
}

resource "aws_iam_role" "maintenance" {
  name = "${var.name}-maintenance"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "ec2.amazonaws.com"
      }
      Action = "sts:AssumeRole"

    }]

  })
}
resource "aws_iam_role_policy_attachment" "maintenance" {
  role       = aws_iam_role.maintenance.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}
resource "aws_iam_instance_profile" "maintenance" {
  name = "${var.name}-maintenance"
  role = aws_iam_role.maintenance.name
}
resource "aws_instance" "maintenance" {
  ami                         = data.aws_ami.amazon_linux.id
  instance_type               = "t3.micro"
  subnet_id                   = aws_subnet.private[0].id
  vpc_security_group_ids      = [aws_security_group.maintenance.id]
  iam_instance_profile        = aws_iam_instance_profile.maintenance.name
  associate_public_ip_address = false
  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
  }
  root_block_device {
    encrypted   = true
    volume_type = "gp3"
    volume_size = 12
  }
  tags = {
    Name = "${var.name}-ssm-maintenance"
  }
}
