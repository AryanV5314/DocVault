data "aws_iam_policy_document" "ecr_push" {
  statement {
    sid       = "AllowECRAuthorizationToken"
    effect    = "Allow"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  statement {
    sid    = "AllowScopedECRPushAndPull"
    effect = "Allow"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:CompleteLayerUpload",
      "ecr:DescribeImages",
      "ecr:DescribeRepositories",
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:ListImages",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = var.repository_arns
  }

  dynamic "statement" {
    for_each = var.allow_create_repository ? [1] : []
    content {
      sid       = "AllowOptionalRepositoryCreate"
      effect    = "Allow"
      actions   = ["ecr:CreateRepository"]
      resources = var.repository_arns
    }
  }

  # Manual frontend CD uploads a prebuilt zip and starts the deployment.
  dynamic "statement" {
    for_each = length(var.amplify_app_arns) > 0 ? [1] : []
    content {
      sid    = "AllowAmplifyManualDeploy"
      effect = "Allow"
      actions = [
        "amplify:CreateDeployment",
        "amplify:StartDeployment",
        "amplify:GetApp",
        "amplify:GetBranch",
        "amplify:GetJob",
        "amplify:ListJobs",
      ]
      resources = concat(
        var.amplify_app_arns,
        [for arn in var.amplify_app_arns : "${arn}/*"],
      )
    }
  }

  dynamic "statement" {
    for_each = length(var.amplify_app_arns) > 0 ? [1] : []
    content {
      sid       = "AllowAmplifyDiscoverApp"
      effect    = "Allow"
      actions   = ["amplify:ListApps", "amplify:ListBranches"]
      resources = ["*"]
    }
  }
}

resource "aws_iam_policy" "ecr_push" {
  name        = "${var.name_prefix}-ci-ecr-push"
  description = "Least-privilege CI policy for DocVault GitHub Actions (ECR push + Amplify deploy)."
  policy      = data.aws_iam_policy_document.ecr_push.json
  tags        = var.tags
}

# ---------------------------------------------------------------------------
# Option 1: IAM User for GitHub Actions (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY)
# ---------------------------------------------------------------------------
resource "aws_iam_user" "ci" {
  count = var.create_iam_user ? 1 : 0

  name = var.iam_user_name
  path = "/ci/"
  tags = var.tags
}

resource "aws_iam_user_policy_attachment" "ci" {
  count = var.create_iam_user ? 1 : 0

  user       = aws_iam_user.ci[0].name
  policy_arn = aws_iam_policy.ecr_push.arn
}

resource "aws_iam_access_key" "ci" {
  count = var.create_iam_user && var.create_access_key ? 1 : 0

  user = aws_iam_user.ci[0].name
}

# ---------------------------------------------------------------------------
# Option 2: Optional GitHub OIDC IAM Role (passwordless short-lived tokens)
# ---------------------------------------------------------------------------
resource "aws_iam_openid_connect_provider" "github" {
  count = var.enable_github_oidc && var.create_oidc_provider ? 1 : 0

  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1", "1c58a3a8518e8759bf075b76b750d4f2df264fcd"]
  tags            = var.tags
}

data "aws_iam_openid_connect_provider" "existing_github" {
  count = var.enable_github_oidc && !var.create_oidc_provider ? 1 : 0

  url = "https://token.actions.githubusercontent.com"
}

locals {
  oidc_provider_arn = var.enable_github_oidc ? (
    var.create_oidc_provider
    ? aws_iam_openid_connect_provider.github[0].arn
    : data.aws_iam_openid_connect_provider.existing_github[0].arn
  ) : null
}

data "aws_iam_policy_document" "github_assume_role" {
  count = var.enable_github_oidc ? 1 : 0

  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [local.oidc_provider_arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [for branch in var.github_branches : "repo:${var.github_org}/${var.github_repo}:ref:refs/heads/${branch}"]
    }
  }
}

resource "aws_iam_role" "github_ci" {
  count = var.enable_github_oidc ? 1 : 0

  name               = "${var.name_prefix}-github-ci-ecr-role"
  assume_role_policy = data.aws_iam_policy_document.github_assume_role[0].json
  tags               = var.tags
}

resource "aws_iam_role_policy_attachment" "github_ci" {
  count = var.enable_github_oidc ? 1 : 0

  role       = aws_iam_role.github_ci[0].name
  policy_arn = aws_iam_policy.ecr_push.arn
}
