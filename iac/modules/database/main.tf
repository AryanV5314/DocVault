terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

resource "random_id" "final_snapshot" {
  byte_length = 8
}

resource "aws_db_subnet_group" "main" {
  name       = var.name
  subnet_ids = var.subnet_ids
}

resource "aws_db_instance" "mysql" {
  identifier                 = "${var.name}-mysql"
  engine                     = "mysql"
  engine_version             = "8.0"
  instance_class             = "db.t4g.small"
  allocated_storage          = 50
  max_allocated_storage      = 200
  storage_encrypted          = true
  db_name                    = var.database_name
  username                   = var.database_user
  password                   = var.database_password
  db_subnet_group_name       = aws_db_subnet_group.main.name
  vpc_security_group_ids     = [var.security_group_id]
  multi_az                   = true
  publicly_accessible        = false
  backup_retention_period    = 7
  deletion_protection        = var.deletion_protection
  skip_final_snapshot        = false
  final_snapshot_identifier  = "${var.name}-mysql-final-${random_id.final_snapshot.hex}"
  auto_minor_version_upgrade = true
  tags = {
    Name = "${var.name}-mysql"
  }
}
