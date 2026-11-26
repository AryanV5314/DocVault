# DocVault CI/CD & Amazon ECR Setup Guide

This guide shows what you must set up **manually** (one-time) and what is handled **automatically** by Infrastructure as Code (Terraform) and GitHub Actions pipelines.

## Quick split: Manual vs Automatic

| Task | How it's done |
|------|---------------|
| Create GitHub secrets (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) | **Manual** — one-time, in GitHub repo settings |
| Create IAM user & least-privilege policy | **Automatic** — Terraform (`iac/modules/ci_ecr_iam/`) |
| Create 6 ECR repositories + lifecycle policies | **Automatic** — Terraform (`iac/modules/ecr_repository/`) |
| Create S3 state bucket + DynamoDB lock table | **Automatic** — IaC Create pipeline (`iac/backend/`) |
| Plan & apply infrastructure changes | **Automatic** — `iac-create.yml` on push to `main` or manual dispatch |
| Destroy infrastructure | **Automatic** — `iac-destroy.yml` (manual dispatch only, safety-guarded) |
| CI build, scan, push images to ECR | **Automatic** — `.github/workflows/ci.yml` |

---

## 1. Manual setup (do once)

### GitHub secrets
In your repository: **Settings → Secrets and variables → Actions → Secrets → New repository secret**:

| Secret | Value |
|--------|-------|
| `AWS_ACCESS_KEY_ID` | Access key for IAM user `docvault-github-ci` |
| `AWS_SECRET_ACCESS_KEY` | Secret key for the same IAM user |

> **IAM user already exists?** If you created `docvault-github-ci` manually in AWS IAM (as shown above), Terraform will fail with `EntityAlreadyExists` when it tries to create the same user. By default `create_ci_iam_user = false`, so Terraform skips user creation entirely. Choose one of the following:
> - **Option A (current default):** Keep your manually created user. Terraform will skip user creation (`create_ci_iam_user = false`). Then manually attach the least-privilege policy `docvault-ci-ecr-push` to your existing user in the AWS IAM Console (IAM → Users → `docvault-github-ci` → Add permissions → Attach policies → select `docvault-ci-ecr-push`).
> - **Option B:** If you want Terraform to create the IAM user, set `create_ci_iam_user = true` in `iac/terraform.tfvars` and use a different user name (or delete the manual user first). Then update your GitHub secret `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` to the new user's access key.

### Optional GitHub variables
Only add if you change the defaults (**Settings → Secrets and variables → Actions → Variables**):

| Variable | Default | Purpose |
|----------|---------|---------|
| `AWS_REGION` | `ap-south-1` | AWS region for ECR, state bucket, lock table |
| `ECR_REPO_PREFIX` | `docvault` | Prefix for ECR repositories |


---

## 2. Least-privilege IAM permissions required

The IAM user `docvault-github-ci` (whose keys go into `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`) needs permissions across **2 AWS services** to work properly:

### Service 1 — Amazon ECR (12 actions)
- `ecr:GetAuthorizationToken` on `*` — required for `docker login` to Amazon ECR
- 11 repository-scoped actions on `arn:aws:ecr:<region>:<account-id>:repository/docvault-*`:
  `ecr:BatchCheckLayerAvailability`, `ecr:BatchGetImage`, `ecr:CompleteLayerUpload`,
  `ecr:DescribeImages`, `ecr:DescribeRepositories`, `ecr:GetDownloadUrlForLayer`,
  `ecr:InitiateLayerUpload`, `ecr:ListImages`, `ecr:PutImage`, `ecr:UploadLayerPart`
  (`ecr:CreateRepository` is only needed if the 6 repos were not pre-created by Terraform.)

### Service 2 — AWS IAM (only when provisioning via Terraform)
When you or the IaC Create pipeline runs Terraform to create the IAM user and policy, the credentials additionally need:
- `iam:CreatePolicy`, `iam:GetPolicy`, `iam:CreateUser`, `iam:AttachUserPolicy`
- `iam:CreateAccessKey` (optional; only if `create_ci_access_key = true`)

### Additional services for Terraform state (IaC Create / Destroy pipelines only)
- Amazon S3 — read/write the remote state bucket
- Amazon DynamoDB — read/write the state lock table

**Summary:** CI runtime needs **2 services** (ECR + IAM). Running Terraform for state management additionally needs **S3 + DynamoDB**. No `AdministratorAccess` or broad `AmazonEC2ContainerRegistryFullAccess` is required.

---

## 3. What runs automatically (IaC + pipelines)

### Infrastructure as Code (`iac/`)
All infrastructure is version-controlled in `iac/` and applied via pull requests:
- `iac/backend/` — one-time bootstrap: versioned, encrypted S3 state bucket + DynamoDB lock table
- `iac/modules/ecr_repository/` — 6 ECR repositories with scanning, encryption, lifecycle cleanup
- `iac/modules/ci_ecr_iam/` — least-privilege IAM policy `docvault-ci-ecr-push` + IAM user `docvault-github-ci` (+ optional OIDC role)
- Remote state lives in S3 with DynamoDB locking — never stored locally or managed by an individual

### Create pipeline — `.github/workflows/iac-create.yml`
Runs on push to `main` or manual `workflow_dispatch`. Bootstraps the remote state store, then `terraform plan` + `terraform apply`.

> The backend bootstrap is **idempotent**: before creating the S3 state bucket and DynamoDB lock table, the pipeline checks whether the bucket already exists. If it does, bootstrap is skipped (`create_backend_resources = false`) and the existing resources are reused. Set `create_backend_resources = false` in `iac/terraform.tfvars` when running locally after the bucket already exists.

### Destroy pipeline — `.github/workflows/iac-destroy.yml`
Runs **only** on manual `workflow_dispatch` (never on push/PR). Default `force_delete=true` deletes all images inside ECR repositories before destroying them — since destroy is manual-only, this is safe.

---

## 4. Protect `main` in GitHub

Branch protection rule on `main`:
- Require a pull request before merging
- Require status checks: `CI Gate (Required for Merge)`
- Require branches to be up to date
- Do not allow bypassing

---

## 5. Remote state & version control

- Infrastructure definition: version-controlled in `iac/` (`.tf` files via PR)
- Infrastructure state: remote in versioned, AES-256-encrypted S3 bucket
- State locking: DynamoDB table (no concurrent-run corruption)
- Secrets: only in GitHub Secrets — never in git or `terraform.tfstate`
