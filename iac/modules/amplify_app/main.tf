# ---------------------------------------------------------------------------
# AWS Amplify Hosting for the public frontend.
#
# Two deployment modes are supported by this module:
#   1. Manual upload (default): no `repository` is set and `enable_auto_build`
#      stays false. The CD workflow (.github/workflows/cd-frontend-amplify.yml)
#      builds the Vite bundle, zips `dist/`, creates an Amplify deployment and
#      starts it — so a deploy is always an explicit "Run workflow" click and
#      any previous git tag can be redeployed for rollback.
#   2. Git-connected: pass `repository` and `access_token` and set
#      `enable_auto_build = true` to let Amplify build on every push.
# ---------------------------------------------------------------------------

resource "aws_amplify_app" "this" {
  name        = var.name
  description = var.description
  platform    = var.platform

  repository           = var.repository
  access_token         = var.repository != null ? var.access_token : null
  build_spec           = var.repository != null ? var.build_spec : null
  iam_service_role_arn = var.iam_service_role_arn

  environment_variables = var.environment_variables

  # SPA fallback: rewrite unknown paths to index.html while keeping the
  # requested URL so React Router can render deep links on refresh.
  custom_rule {
    source = "/<*>"
    status = "200"
    target = "/index.html"
  }

  tags = var.tags
}

resource "aws_amplify_branch" "this" {
  app_id       = aws_amplify_app.this.id
  branch_name  = var.branch_name
  display_name = var.branch_name
  stage        = var.stage

  # Manual CD deploys only. Auto-build is opt-in and requires a Git repository.
  enable_auto_build           = var.repository != null && var.enable_auto_build
  enable_pull_request_preview = false

  environment_variables = var.branch_environment_variables
  tags                  = var.tags
}
