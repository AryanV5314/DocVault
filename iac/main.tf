module "ecr_repositories" {
  for_each = toset(var.services)
  source   = "./modules/ecr_repository"

  repository_name      = "${var.ecr_repo_prefix}-${each.key}"
  image_tag_mutability = var.image_tag_mutability
  scan_on_push         = var.scan_on_push
  encryption_type      = var.encryption_type
  kms_key_arn          = var.kms_key_arn
  keep_tagged_count    = var.keep_tagged_count
  untagged_expire_days = var.untagged_expire_days
  force_delete         = var.force_delete_repositories

  tags = {
    Service = each.key
  }
}

module "amplify_frontend" {
  count  = var.enable_amplify_frontend ? 1 : 0
  source = "./modules/amplify_app"

  name        = "${var.project_name}-frontend"
  description = "DocVault public frontend (Vite/React)"
  branch_name = var.amplify_branch_name
  platform    = "WEB"

  repository        = var.amplify_repository
  access_token      = var.amplify_access_token
  enable_auto_build = false
  environment_variables = merge(var.amplify_environment_variables, {
    VITE_API_BASE_URL = module.api_gateway.api_base_url
  })

  tags = {
    Service = "frontend"
  }

  # The CI policy grants Amplify permissions scoped to apps/* in this account,
  # so it must exist before the app is created (the app is created with tags,
  # which requires amplify:TagResource).
  depends_on = [module.ci_ecr_iam]
}

module "ci_ecr_iam" {
  source = "./modules/ci_ecr_iam"

  name_prefix = var.project_name
  environment = var.environment
  repository_arns = concat(
    [for repo in module.ecr_repositories : repo.repository_arn],
    [for repo in module.monitoring_repositories : repo.repository_arn],
  )
  allow_create_repository = false
  existing_policy_arn     = var.ci_policy_arn

  enable_amplify_permissions = var.enable_amplify_frontend

  create_iam_user   = var.create_ci_iam_user
  iam_user_name     = var.ci_iam_user_name
  create_access_key = var.create_ci_access_key

  enable_github_oidc   = var.enable_github_oidc
  create_oidc_provider = var.create_oidc_provider
  github_org           = var.github_org
  github_repo          = var.github_repo
  github_branches      = var.github_branches
}

module "network" {
  source     = "./modules/network"
  name       = "${var.project_name}-${var.environment}"
  aws_region = var.aws_region
}

# Prometheus and Grafana images are built from ./monitoring by
# ci-monitoring.yml. They live outside var.services because that list drives
# the application ECS services, and these two have their own module.
module "monitoring_repositories" {
  for_each = toset(["prometheus", "grafana"])
  source   = "./modules/ecr_repository"

  repository_name      = "${var.ecr_repo_prefix}-${each.key}"
  image_tag_mutability = var.image_tag_mutability
  scan_on_push         = var.scan_on_push
  encryption_type      = var.encryption_type
  kms_key_arn          = var.kms_key_arn
  keep_tagged_count    = var.keep_tagged_count
  untagged_expire_days = var.untagged_expire_days
  force_delete         = var.force_delete_repositories

  tags = {
    Service = "monitoring"
  }
}

module "redis" {
  source = "./modules/redis"

  name                   = "${var.project_name}-${var.environment}"
  vpc_id                 = module.network.vpc_id
  subnet_ids             = module.network.database_subnet_ids
  task_security_group_id = module.network.task_security_group_id
  node_type              = var.redis_node_type
  node_count             = var.redis_node_count
}

module "database" {
  source              = "./modules/database"
  name                = "${var.project_name}-${var.environment}"
  database_name       = var.database_name
  database_user       = var.database_user
  database_password   = var.database_password
  deletion_protection = var.database_deletion_protection
  subnet_ids          = module.network.database_subnet_ids
  security_group_id   = module.network.database_security_group_id
}

module "s3" {
  source               = "./modules/s3"
  name                 = "${var.project_name}-${var.environment}"
  document_bucket_name = var.document_bucket_name
}

module "secrets_manager" {
  source                  = "./modules/secrets_manager"
  name                    = "${var.project_name}-${var.environment}"
  database_password       = var.database_password
  jwt_secret              = var.jwt_secret
  admin_api_key           = var.admin_api_key
  admin_email             = var.admin_email
  admin_password          = var.admin_password
  document_encryption_key = var.document_encryption_key
  ses_smtp_username       = var.ses_smtp_username
  ses_smtp_password       = var.ses_smtp_password
  redis_password          = module.redis.auth_token
}

module "ses" {
  source      = "./modules/ses"
  admin_email = var.admin_email
}

module "application" {
  source                 = "./modules/application"
  project_name           = var.project_name
  environment            = var.environment
  region                 = var.aws_region
  ecr_repo_prefix        = var.ecr_repo_prefix
  frontend_url           = var.frontend_url
  admin_email            = var.admin_email
  database_name          = var.database_name
  database_user          = var.database_user
  database_endpoint      = module.database.endpoint
  redis_host             = module.redis.primary_endpoint
  redis_port             = module.redis.port
  document_bucket        = module.s3.document_bucket
  runtime_secret_arn     = module.secrets_manager.runtime_secret_arn
  vpc_id                 = module.network.vpc_id
  private_subnet_ids     = module.network.private_subnet_ids
  alb_security_group_id  = module.network.alb_security_group_id
  task_security_group_id = module.network.task_security_group_id
  task_minimum           = var.min_tasks
  task_maximum           = var.max_tasks
  depends_on             = [module.ecr_repositories, module.ses]
}

module "monitoring" {
  source = "./modules/monitoring"

  name                          = "${var.project_name}-${var.environment}"
  region                        = var.aws_region
  ecr_repo_prefix               = var.ecr_repo_prefix
  vpc_id                        = module.network.vpc_id
  private_subnet_ids            = module.network.private_subnet_ids
  task_security_group_id        = module.network.task_security_group_id
  alb_security_group_id         = module.network.alb_security_group_id
  maintenance_security_group_id = module.network.maintenance_security_group_id
  alb_arn                       = module.application.alb_arn
  runtime_secret_arn            = module.secrets_manager.runtime_secret_arn
  admin_email                   = var.admin_email
  grafana_public_url            = "http://${module.application.alb_dns_name}:3001"

  depends_on = [module.application, module.monitoring_repositories, module.secrets_manager]
}

module "api_gateway" {
  source                     = "./modules/api_gateway"
  name                       = "${var.project_name}-${var.environment}"
  frontend_url               = var.frontend_url
  private_subnet_ids         = module.network.private_subnet_ids
  vpc_link_security_group_id = module.network.vpc_link_security_group_id
  alb_listener_arn           = module.application.alb_listener_arn
}
