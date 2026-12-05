# DocVault CI/CD, Infrastructure & Deployment Guide

This guide separates what you set up **manually** (one-time) from what is
handled **automatically** by Terraform and GitHub Actions.

## Quick split: Manual vs Automatic

| Task | How it's done |
|------|---------------|
| Create GitHub secrets (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) | **Manual** — one-time, in GitHub repo settings |
| Create IAM user & least-privilege policy (ECR push + Amplify deploy) | **Automatic** — Terraform (`iac/modules/ci_ecr_iam/`) |
| Create the ECR repositories + lifecycle policies (4 APIs, `admin-web`, `grafana`, `prometheus`) | **Automatic** — Terraform (`iac/modules/ecr/`) |
| Create S3 state bucket | **Automatic** — inside the manual IaC Deploy pipeline (`iac/backend/`) |
| Validate Terraform on every `iac/` change | **Automatic** — `iac-validate.yml` (fmt + validate, never applies) |
| Apply infrastructure changes | **Manual only** — `iac-deploy.yml` (`workflow_dispatch`, confirm = `apply`) |
| Destroy infrastructure | **Manual only** — `iac-destroy.yml` (`workflow_dispatch`, safety-guarded) |
| Create the Amplify app + `main` branch | **Automatic** — Terraform (`iac/modules/amplify/`), applied by `iac-deploy.yml` |
| Generate every credential (JWT, document key, admin password, Redis token, SES SMTP user, Grafana) | **Automatic** — Terraform writes them to Secrets Manager; no `PROD_*` GitHub secret is needed |
| Deploy the frontend to Amplify | **Manual only** — `cd-frontend-amplify.yml` |
| CI build, scan, semver-tag and push images to ECR | **Automatic** — per-service pipelines in `.github/workflows/ci-*.yml` |
| Create a semantic release tag (`vX.Y.Z`) and versioned images | **Manual only** — `release.yml` |

---

## 1. Manual setup (do once)

### GitHub secrets
**Settings → Secrets and variables → Actions → Secrets → New repository secret**:

| Secret | Value |
|--------|-------|
| `AWS_ACCESS_KEY_ID` | Access key for IAM user `docvault-github-ci` |
| `AWS_SECRET_ACCESS_KEY` | Secret key for the same IAM user |

> **IAM user already exists?** By default `create_ci_iam_user = false`, so
> Terraform skips user creation. Attach the least-privilege policy
> `docvault-ci-ecr-push` to your existing user manually (IAM → Users →
> `docvault-github-ci` → Add permissions → Attach policies). The policy now
> includes the Amplify actions needed by the frontend CD workflow.
> To let Terraform create the user, set `create_ci_iam_user = true` and update
> the secrets with its access key.

### Optional GitHub variables
**Settings → Secrets and variables → Actions → Variables**:

| Variable | Default | Purpose |
|----------|---------|---------|
| `AWS_REGION` | `ap-south-1` | AWS region for ECR, S3 state, Amplify |
| `ECR_REPO_PREFIX` | `docvault` | Prefix for ECR repositories |
| `AMPLIFY_APP_ID` | *(looked up by name)* | Amplify app ID for `cd-frontend-amplify.yml` — copy from `terraform output amplify_app_id` |
| `AMPLIFY_APP_NAME` | `docvault-frontend` | Fallback lookup name if `AMPLIFY_APP_ID` is not set |
| `AMPLIFY_BRANCH` | `main` | Amplify branch that receives deployments |
| `VITE_API_BASE_URL` | *(empty)* | Public API URL baked into the Amplify build (Amplify cannot proxy `/api` like nginx) |

---

## 2. Least-privilege IAM permissions required

The IAM user `docvault-github-ci` needs permissions across **3 AWS services**:

### Amazon ECR
- `ecr:GetAuthorizationToken` on `*`
- Repository-scoped on `arn:aws:ecr:<region>:<account-id>:repository/docvault-*`:
  `BatchCheckLayerAvailability`, `BatchGetImage`, `CompleteLayerUpload`,
  `DescribeImages`, `DescribeRepositories`, `GetDownloadUrlForLayer`,
  `InitiateLayerUpload`, `ListImages`, `PutImage`, `UploadLayerPart`

### AWS Amplify
CD runtime (deploying a build): app/branch/job scoped on Amplify `apps/*` in
this account + region — `amplify:CreateDeployment`, `amplify:StartDeployment`,
`amplify:GetApp`, `amplify:GetBranch`, `amplify:GetJob`, `amplify:ListJobs`,
`amplify:ListTagsForResource`, plus `amplify:ListApps` on `*` only when the app
ID is resolved by name (set `AMPLIFY_APP_ID` to avoid this).

Provisioning via Terraform additionally needs `amplify:CreateApp`,
`amplify:UpdateApp`, `amplify:DeleteApp`, `amplify:CreateBranch`,
`amplify:UpdateBranch`, `amplify:DeleteBranch`, `amplify:TagResource`,
`amplify:UntagResource` — all granted by `iac/modules/ci_ecr_iam/`.

### AWS IAM (only when provisioning via Terraform)
`iam:CreatePolicy`, `iam:GetPolicy`, `iam:CreateUser`, `iam:AttachUserPolicy`,
and optionally `iam:CreateAccessKey`.

### Terraform state (IaC Deploy / Destroy only)
- Amazon S3 — read/write the versioned state bucket (also holds the
  `terraform.tfstate.tflock` object used for native locking)

**Summary:** CI runtime needs ECR + Amplify. Applying Terraform additionally
needs IAM + S3. No `AdministratorAccess` required.

---

## 3. Infrastructure as Code (`iac/`)

All infrastructure is version-controlled:

| Path | Contents |
|------|----------|
| `iac/` | Root stack: composition, shared locals, data sources and the SSM URL parameters |
| `iac/backend/` | One-time bootstrap: versioned, encrypted S3 state bucket |
| `iac/modules/network/` | VPC, public/app/data subnets, one NAT gateway, private routes, REJECT flow logs |
| `iac/modules/security_groups/` | The six security groups (vpc link, ALB, tasks, Aurora, Redis, bastion) and their rules |
| `iac/modules/kms/` | Two rotated keys: document objects (SSE-KMS) and data stores/secrets |
| `iac/modules/ecr/` | Repositories with scanning, KMS encryption and a 40-image rollback window |
| `iac/modules/database/` | Aurora MySQL cluster, parameter group, instances, managed master secret |
| `iac/modules/redis/` | ElastiCache Redis (TLS + AUTH) and the generated auth token |
| `iac/modules/s3/` | Encrypted, versioned document bucket and the frontend artifact bucket |
| `iac/modules/secrets/` | Generated runtime, SMTP and Grafana secrets |
| `iac/modules/ses/` | SES identity (domain or single address), DKIM, MAIL FROM, SMTP IAM user |
| `iac/modules/iam/` | ECS trust policy, shared execution role and one task role per API |
| `iac/modules/alb/` | Internal ALB, target groups, listener and path rules |
| `iac/modules/api_gateway/` | HTTP API + VPC link + throttled default stage with access logs |
| `iac/modules/amplify/` | AWS Amplify app, production branch and the `/api/*` rewrite to the HTTP API |
| `iac/modules/ecs/` | ECS cluster, Cloud Map namespace, task definitions, services and autoscaling |
| `iac/modules/admin_access/` | Private admin-web + Grafana, the SSM bastion and the tunnel policy |
| `iac/modules/monitoring/` | Managed Prometheus workspace and the SNS alarm topic |
| `iac/modules/alarms/` | The 5xx/unhealthy (deployment rollback), CPU, Aurora, Redis and API alarms |
| `iac/modules/dr/` | Optional Aurora Global Database secondary and S3 cross-region replication |
| `iac/modules/ci_ecr_iam/` | Least-privilege CI policy `docvault-ci-ecr-push` (+ optional IAM user / OIDC role) |

Remote state lives in S3 with native S3 locking (`use_lockfile`, Terraform
>= 1.10) and is never stored locally.

### Validate — `.github/workflows/iac-validate.yml`
Runs on **pull requests and pushes that touch `iac/**`**. It runs
`terraform fmt -check -recursive`, then `terraform init -backend=false` and
`terraform validate` for the root module and the state bootstrap module.
It uses no AWS credentials and **never creates or changes infrastructure** —
infrastructure PRs get fast, safe feedback.

### Deploy — `.github/workflows/iac-deploy.yml` (manual)
The **only** workflow that applies Terraform. Run it from `main` via
**Actions → IaC Deploy (Terraform Apply) → Run workflow** and type `apply` in
the confirmation input. It bootstraps the remote state idempotently, plans,
applies, and publishes the outputs (ECR URLs, Amplify app ID/URL) to the job
summary. Nothing applies automatically on merge.

### Destroy — `.github/workflows/iac-destroy.yml` (manual)
`workflow_dispatch` only. Default `force_delete=true` deletes images inside ECR
repositories before removing them; set it to `false` to make destroy fail when
a repository is not empty.

### Amplify (frontend hosting)
Terraform creates an Amplify app and a branch (default `main`) in
**manual-deploy mode** (`enable_auto_build = false`, no Git repository
connection). That is deliberate: deployments happen only from the CD workflow,
so a deploy is always an explicit action and any previous tag can be redeployed.

To let Amplify build from Git instead, set `amplify_repository` and
`amplify_access_token` in `iac/terraform.tfvars` and flip
`enable_auto_build = true` in the module call.

---

## 4. Protect `main` in GitHub

Branch protection rule on `main`:
- Require a pull request before merging
- Require status checks — one gate per service, so a frontend PR does not wait
  for backend checks and vice versa (names follow GitHub's
  `<caller job> / <called job>` form):
  - `user-service / CI Gate`
  - `content-service / CI Gate`
  - `document-service / CI Gate`
  - `admin-service / CI Gate`
  - `frontend / CI Gate`
  - `admin-frontend / CI Gate`
  - `Terraform fmt & validate`
- Require branches to be up to date
- Do not allow bypassing

Path-filtered workflows do not report a check when their paths are untouched,
so GitHub can keep those required checks pending on unrelated PRs. Keep the
service gates required only if your team always touches every service, or treat
the per-service gates as advisory and require `Terraform fmt & validate` plus
the relevant service gate.

---

## 5. Remote state & version control

- Infrastructure definition: `iac/` (PRs)
- Infrastructure state: remote, versioned, AES-256-encrypted S3 bucket
- Locking: S3 native locking (`use_lockfile`) — no DynamoDB table, no
  concurrent-apply corruption
- Secrets: only in GitHub Secrets — never in git or `terraform.tfstate`

---

## 6. Six Independent Service CI Pipelines

Two **reusable** workflows hold the shared logic; six thin callers decide what
runs:

| Reusable workflow | Used by |
|-------------------|---------|
| `.github/workflows/reusable-python-service-ci.yml` | all four FastAPI services |
| `.github/workflows/reusable-node-ci.yml` | `frontend` and `admin` Vite apps |

| Pipeline | Trigger paths | Image / ECR repository |
|----------|---------------|------------------------|
| `ci-user-service.yml` | `backend/user-service/**`, `backend/shared/**`, `backend/requirements*.txt`, `pyproject.toml` | `docvault-user-api` |
| `ci-content-service.yml` | `backend/content-service/**`, `backend/shared/**`, `backend/requirements*.txt`, `pyproject.toml` | `docvault-content-api` |
| `ci-document-service.yml` | `backend/document-service/**`, `backend/shared/**`, `backend/requirements*.txt`, `pyproject.toml` | `docvault-document-api` |
| `ci-admin-service.yml` | `backend/admin-service/**`, `backend/shared/**`, `backend/requirements*.txt`, `pyproject.toml` | `docvault-admin-api` |
| `ci-frontend.yml` | `frontend/**` | `docvault-frontend` |
| `ci-admin-frontend.yml` | `admin/**` | `docvault-admin-frontend` |

Every pipeline also runs on `push` of a `v*` tag (path filters are ignored for
tags), which is how release builds produce exact-version images.

Each backend pipeline runs four stages:

1. **Code quality** — `compileall`, Ruff (lint + bandit rules), Bandit SAST,
   `pip-audit`. Runs in parallel with tests.
2. **Tests** — pytest for that service plus `backend/tests/shared`; JUnit
   artifact uploaded.
3. **Docker** — build, smoke-test the real container (non-root,
   `import app.main`, `/openapi.json`, `/health`), then a Trivy scan of all
   severities summarised in the job page.
4. **Gate** — `<service> / CI Gate`, fails if any stage failed.

Frontend pipelines run `npm ci`, the unsafe-DOM/XSS grep, `npm run build`,
`npm audit`, then build the nginx image, check `nginx -t`, verify `/healthz`
and `/` return 200, scan it, and push.

### Caching and concurrency

- `setup-python` / `setup-node` cache pip and npm downloads per lockfile.
- Docker layers cached with `type=gha` per image plus a local BuildKit cache.
- Trivy DB cached per image with a shared fallback key.
- `concurrency: ci-<service>-<ref>` cancels superseded PR runs; `main` runs are
  never cancelled.

### Image vulnerability policy (`.github/scripts/trivy_gate.py`)

Trivy scans `UNKNOWN,LOW,MEDIUM,HIGH,CRITICAL` including findings with no
published fix, so ECR and CI show the same numbers. The gate posts a
total/fixable/unfixed table plus the finding list to the job summary, and fails
the build on **fixable CRITICAL/HIGH**. Unfixed findings are reported but do
not block. Tune per service in its caller:

```yaml
with:
  trivy_fail_severity: "CRITICAL,HIGH"
  trivy_fail_on_medium: true     # also block fixable MEDIUM
  trivy_ignore_unfixed: true     # hide unfixed findings
```

Reports are uploaded as the `trivy-<image>` artifact for 14 days. The backend
Dockerfiles delete the base image's bundled `pip`/`setuptools`/`wheel` (the
runtime uses the prebuilt virtualenv), which removed the only fixable findings.

---

## 7. Semantic versioning & rollback

Versions come from git tags `vMAJOR.MINOR.PATCH` (`.github/scripts/semver.py`):

- `HEAD` exactly tagged `v1.4.0` → images are tagged `v1.4.0` (a release).
- Otherwise the next version is derived from conventional commits since the
  highest reachable tag — `type!:` / `BREAKING CHANGE` → major, `feat:` →
  minor, everything else → patch — and images are tagged
  `v1.4.1-<shortsha>` (a pre-release build).
- Every build also gets `sha-<shortsha>`; `latest` moves only on `main`.

### Releases — `.github/workflows/release.yml` (manual)

**Actions → Release (semantic version) → Run workflow**, choose `auto` or force
`major`/`minor`/`patch`, optionally `dry_run`. It computes the next version,
creates and pushes the `vX.Y.Z` tag, and builds/tests/scans/pushes **all six
images** at exactly that version. The `Release Gate` job fails if any image
fails.

### Rollback

Images are never overwritten with a version tag, so rollback is picking an
older tag:

```bash
# list available versions for an image
aws ecr describe-images --repository-name docvault-user-api \
  --query 'sort_by(imageDetails,&imagePushedAt)[].imageTags' --output text

# deploy a previous version (example: ECS/Kubernetes manifest update)
docvault-user-api:v1.3.0
```

The same tags exist for every service, so a release `v1.4.0` is a consistent
six-image set. To rebuild an old release from source, run the release workflow
with `dry_run` to inspect the version, then redeploy the existing tag.

Retention: the ECR lifecycle policy keeps the most recent
`keep_tagged_count` images per repository (default 20). Raise it in
`terraform.tfvars` if you need to roll back further than that.

---

## 8. Frontend CD — AWS Amplify (manual)

**Actions → CD — Frontend (AWS Amplify) → Run workflow**

| Input | Meaning |
|-------|---------|
| `ref` | Branch or tag to deploy. `main` = latest code; an older `vX.Y.Z` tag = rollback |
| `api_base_url` | `VITE_API_BASE_URL` for the build (falls back to the repo variable) |

What it does: checks out the chosen ref, `npm ci`, builds the Vite bundle, zips
`dist/`, resolves the Amplify app (`AMPLIFY_APP_ID` variable or by name), calls
`amplify create-deployment`, uploads the zip, starts the deployment, and polls
the job until it succeeds or fails. It never runs automatically.

**Important:** Amplify hosts static files only. The nginx container proxies
`/api/*` to the backend services, but Amplify cannot. Set `VITE_API_BASE_URL`
(repo variable or workflow input) to the public backend URL and ensure that
gateway allows the Amplify domain in CORS.

Rollback = run the workflow again with the `vX.Y.Z` tag you want to restore.

---

## 9. Infrastructure deploy workflow (summary)

| Workflow | Trigger | Effect |
|----------|---------|--------|
| `iac-validate.yml` | PR / push touching `iac/**`, manual | `fmt -check` + `validate` only, no AWS calls |
| `iac-deploy.yml` | Manual (`confirm = apply`) | Bootstrap state + `terraform plan` + `apply` (ECR, IAM, Amplify) |
| `iac-destroy.yml` | Manual | `terraform destroy` with optional force-delete of ECR images |
