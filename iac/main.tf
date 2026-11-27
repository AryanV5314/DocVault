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

  repository            = var.amplify_repository
  access_token          = var.amplify_access_token
  enable_auto_build     = false
  environment_variables = var.amplify_environment_variables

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
