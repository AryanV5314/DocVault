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

  name_prefix             = var.project_name
  environment             = var.environment
  repository_arns         = [for repo in module.ecr_repositories : repo.repository_arn]
  allow_create_repository = false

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

# CloudWatch alarms publish here. Confirm the email subscription once in the
# inbox for PROD_ADMIN_EMAIL; after that alerts arrive without any dashboard.
resource "aws_sns_topic" "alerts" {
  name = "${var.project_name}-${var.environment}-alerts"
}

resource "aws_sns_topic_subscription" "alerts_email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.admin_email
}

module "redis" {
  source = "./modules/redis"

  name                   = "${var.project_name}-${var.environment}"
  vpc_id                 = module.network.vpc_id
  subnet_ids             = module.network.database_subnet_ids
  task_security_group_id = module.network.task_security_group_id
  node_type              = var.redis_node_type
  node_count             = var.redis_node_count
  alarm_actions          = [aws_sns_topic.alerts.arn]
}

module "database" {
  source            = "./modules/database"
  name              = "${var.project_name}-${var.environment}"
  database_name     = var.database_name
  database_user     = var.database_user
  database_password = var.database_password
  subnet_ids        = module.network.database_subnet_ids
  security_group_id = module.network.database_security_group_id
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
  source                     = "./modules/application"
  project_name               = var.project_name
  environment                = var.environment
  region                     = var.aws_region
  ecr_repo_prefix            = var.ecr_repo_prefix
  frontend_url               = var.frontend_url
  admin_email                = var.admin_email
  database_name              = var.database_name
  database_user              = var.database_user
  database_endpoint          = module.database.endpoint
  database_identifier        = module.database.identifier
  redis_host                 = module.redis.primary_endpoint
  redis_port                 = module.redis.port
  redis_replication_group_id = module.redis.replication_group_id
  alarm_actions              = [aws_sns_topic.alerts.arn]
  document_bucket            = module.s3.document_bucket
  document_bucket_arn        = module.s3.document_bucket_arn
  runtime_secret_arn         = module.secrets_manager.runtime_secret_arn
  vpc_id                     = module.network.vpc_id
  private_subnet_ids         = module.network.private_subnet_ids
  alb_security_group_id      = module.network.alb_security_group_id
  task_security_group_id     = module.network.task_security_group_id
  task_minimum               = var.min_tasks
  task_maximum               = var.max_tasks
  depends_on                 = [module.ecr_repositories, module.ses]
}

module "api_gateway" {
  source                     = "./modules/api_gateway"
  name                       = "${var.project_name}-${var.environment}"
  frontend_url               = var.frontend_url
  private_subnet_ids         = module.network.private_subnet_ids
  vpc_link_security_group_id = module.network.vpc_link_security_group_id
  alb_listener_arn           = module.application.alb_listener_arn
}
