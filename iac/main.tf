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

module "ci_ecr_iam" {
  source = "./modules/ci_ecr_iam"

  name_prefix             = var.project_name
  repository_arns         = [for repo in module.ecr_repositories : repo.repository_arn]
  allow_create_repository = false

  create_iam_user   = var.create_ci_iam_user
  iam_user_name     = var.ci_iam_user_name
  create_access_key = var.create_ci_access_key

  enable_github_oidc   = var.enable_github_oidc
  create_oidc_provider = var.create_oidc_provider
  github_org           = var.github_org
  github_repo          = var.github_repo
  github_branches      = var.github_branches
}
