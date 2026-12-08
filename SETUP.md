# DocVault – Setup guide (AWS, step by step)

Follow the steps **in order**. Each step says what to type, what you should see, and what to
do if it fails. Steps 1–13 are done **once from your computer**. After that, GitHub Actions
deploys every code change for you.

> **Already applied an older revision of this project against your account?** Do
> **Appendix A first**, then continue from step 9.

Example values (replace with yours):

| Item | Example |
|---|---|
| AWS region | `ap-south-1` (Mumbai) |
| AWS account id | `123456789012` |
| GitHub repo | `YOUR-USERNAME/docvault-old` |
| Your email | `aryan@gmail.com` |
| Image tag | `a1b2c3d4e5f6` |

---

## 0. What you are building (read once)

```
 PUBLIC                                      PRIVATE (no internet, no public address)
 ──────                                      ─────────────────────────────────────────
 Users → Amplify ─┬─ website (React build)   ECS Fargate containers:
                  └─ /api/* → API Gateway →    user-service · document-service
                               VPC Link →       content-service
                               internal ALB     admin-service   (admin API, NOT on the load balancer)
                                                admin-web       (admin console: nginx + React)
                                                grafana         (dashboards over AMP)
                                                + a Prometheus agent sidecar in every API task
                                              Aurora MySQL · ElastiCache Redis · S3 (encrypted) · SES

 Outbound only: private subnets → ONE NAT gateway → internet gateway (image pulls, logs,
                secrets, SES, S3, AMP). No VPC endpoints.

 Metrics: every API task → 127.0.0.1:8000/metrics → Prometheus agent → Amazon Managed
          Prometheus (SigV4, task role) → Grafana.

 You (admin) ── scripts/admin-tunnel.sh ── AWS Session Manager ── tiny private server ── admin-web
```

**Scaling:** every service runs **one task** while the stack is quiet. ECS starts another task
as soon as the average CPU passes **70%** (or memory passes 80%) and removes one after five quiet
minutes, up to **4 tasks per service**. The API services take Spot capacity first and fall back
to on-demand; `admin-service` stays on-demand so the console never loses its only task.

| Part | Where it runs | How you reach it |
|---|---|---|
| **User website** | **Amplify** (the only Amplify app) | `https://main.dxxxx.amplifyapp.com` (or your domain later) |
| User / document / content APIs | ECS containers | through the website's `/api/*` |
| **Admin console** (screens) | ECS container `admin-web` | **private tunnel only** → `http://localhost:8443` |
| Admin API | ECS container `admin-service` | only from `admin-web` |
| **Grafana** | ECS container `grafana` | private tunnel → `http://localhost:8443/grafana/` |
| **Prometheus** | sidecar in every API task, remote-writes to Amazon Managed Prometheus | seen in Grafana |

The admin console and Grafana have **no public address at all**. You open a tunnel from your
computer with one command (step 12). Anyone without AWS permission cannot reach them.

**There is no CloudFront distribution of your own.** Amplify serves the site and proxies
`/api/*` to the HTTP API, so website and API share one origin (first-party cookies, no CORS).
Nothing here needs an account "verified for CloudFront", and there is no WAF to pay for.

**The first boot creates the database.** `backend/mysql.sql` is copied into every API image as
`/srv/schema.sql`. The first task that reaches Aurora applies it (45 tables plus the seed
content, plans and admin roles) under a MySQL advisory lock and writes a `schema_ready` marker;
every later start, on every service and replica, returns immediately. There is no migration
image, no migration task and no `run-migrations.sh`: start the services and the schema appears.
The services connect as the cluster's **master user**, whose password is the RDS-managed secret.

**Local development** is the same stack minus AWS: `docker compose up` runs the four APIs, both
frontends, MySQL (seeded from `backend/mysql.sql`) and Redis, with `AVATAR_BACKEND=local`,
`STORAGE_BACKEND=local` and `TRUSTED_PROXY_HOPS` unset (no proxy in front of uvicorn).

**No domain is needed.** Add one later in step 16.

**Rough cost:** about **USD 700–950/month** with the default sizes (Aurora is the largest part,
then Fargate, then the load balancer and the NAT gateway at about USD 35/month). For a test, use
the cheaper settings in Appendix C and **delete everything when you stop**.

> **Honest note:** Terraform is checked with `fmt`/`validate` and the resource graph, but it has
> not been applied where these files were written. The first `plan` may still show a small error.
> That is why step 8 runs `plan` before `apply`.

---

## 1. Install the tools

You need: **AWS CLI v2, Session Manager plugin, Terraform (1.10+), Docker Desktop, jq, git, Node.js 20+, GitHub CLI (gh)**.

**Which terminal?** Use **Git Bash** or **WSL (Ubuntu)**. The scripts are *bash* scripts and do
**not** work in PowerShell. (An MSYS2 "UCRT64" shell also works.)

| Tool | Windows (PowerShell, then reopen the terminal) | macOS / Ubuntu |
|---|---|---|
| AWS CLI | `winget install Amazon.AWSCLI` | `brew install awscli` / AWS website |
| Terraform | `winget install Hashicorp.Terraform` | `brew install terraform` |
| Docker Desktop | `winget install Docker.DockerDesktop` (then start it) | Docker website |
| jq | `winget install jqlang.jq` (MSYS2: `pacman -S mingw-w64-ucrt-x86_64-jq`) | `brew install jq` / `sudo apt install jq` |
| Git | `winget install Git.Git` | `brew install git` |
| Node.js | `winget install OpenJS.NodeJS.LTS` | `brew install node` |
| GitHub CLI | `winget install GitHub.cli` | `brew install gh` |
| **Session Manager plugin** | download and run `https://s3.amazonaws.com/session-manager-downloads/plugin/latest/windows/SessionManagerPluginSetup.exe` | `brew install --cask session-manager-plugin` or the AWS download page |

Check (in Git Bash):

```bash
aws --version && terraform -version && docker --version && jq --version && gh --version && node --version
session-manager-plugin          # prints "The Session Manager plugin was installed successfully..."
```

Docker Desktop must be **running** (whale icon in the taskbar).

> If `jq` says "not recognized" in PowerShell, you are in the wrong terminal. Open **Git Bash**.

---

## 2. Create an AWS admin user and log in from your computer

1. AWS console → **IAM → Users → Create user** → name `my-admin`.
2. **Attach policies directly** → tick **AdministratorAccess** → create.
3. Open the user → **Security credentials → Create access key → Command Line Interface (CLI)**. Copy both values (shown once).
4. In Git Bash:

```bash
aws configure
# AWS Access Key ID:     AKIA................
# AWS Secret Access Key: ****************************************
# Default region name:   ap-south-1
# Default output format: json

aws sts get-caller-identity
# { "Account": "123456789012", "Arn": "arn:aws:iam::123456789012:user/my-admin" }
```

Done when you see your account number.

---

## 3. Put the project in GitHub

```bash
cd "/d/Docvault-production (1)/docvault"   # your project folder (keep the quotes if it has spaces)
gh auth login                                  # GitHub.com → HTTPS → login with browser
git init -b main                               # skip if it already is a git repo with a commit
git add -A && git commit -m "Initial commit"
gh repo create YOUR-USERNAME/docvault-old --private --source=. --push
```

> The scripts use the git commit id as the image tag, so the folder **must be a git repo with at
> least one commit**. If it already is one, just commit everything.

---

## 4. Choose your settings

The template is `iac/terraform.tfvars.example`. Copy it, then change only the two email lines:

```bash
cd iac
cp terraform.tfvars.example terraform.tfvars
```

```hcl
alarm_email = "aryan@gmail.com"   # gets alarm emails
admin_email = "aryan@gmail.com"   # = your admin LOGIN, and the sender of emails until you own a domain
```

Leave these as they are (no domain yet):

```hcl
domain_name      = ""
hosted_zone_name = ""
image_tag        = "bootstrap"
```

Every credential – the runtime secret, the SES SMTP user, the Grafana admin password, the
document encryption key – is generated by Terraform into Secrets Manager. You do **not** create a
`.env` file for production and nothing sensitive belongs in `terraform.tfvars`.

Check the database version exists in your region:

```bash
aws rds describe-db-engine-versions --engine aurora-mysql \
  --query 'DBEngineVersions[?starts_with(EngineVersion,`8.0.mysql_aurora.3`)].EngineVersion' --output text
```

If the version `aurora_engine_version` in `iac/variables.tf` is not in that list, put one from the
list there.

---

## 5. Create the Terraform state bucket (one time)

```bash
cd backend
terraform init
terraform apply                      # type: yes
terraform output state_bucket_name    # "docvault-terraform-state-123456789012"
cd ../..
```

Write down the bucket name.

---

## 6. Create the image registries (phase A)

Containers need images, and images need a registry first.

```bash
cd iac
terraform init -backend-config="bucket=docvault-terraform-state-123456789012"   # YOUR bucket name

terraform apply -var-file=terraform.tfvars -target=module.ecr                     # type: yes
cd ../..
```

Terraform ends with *"Warning: Applied changes may be incomplete … -target"*. **That is normal and
safe**: only the registries and the KMS key that encrypts them were created on purpose.

---

## 7. Build and upload ALL images (10–20 minutes the first time)

This builds **7 images**: the 4 API services, **admin-web** (admin console), **grafana**, and the
**Prometheus agent sidecar**.

```bash
TAG=$(scripts/bootstrap-images.sh | tail -1)
echo $TAG                       # a1b2c3d4e5f6
```

You can run it again safely: images that are already uploaded are skipped.

> **New terminal later?** `TAG` is forgotten. Get it back with
> `TAG=$(git rev-parse --short=12 HEAD)` or, after step 8,
> `TAG=$(grep '^image_tag' iac/terraform.tfvars | cut -d'"' -f2)`.

---

## 8. Build everything else (phase B) – 25–35 minutes

```bash
cd iac
terraform fmt -recursive ../ >/dev/null          # tidies formatting (optional)
terraform plan -var-file=terraform.tfvars -var image_tag=$TAG -out=tfplan
```

The last lines should say `Plan: NN to add, 0 to change, 0 to destroy.`
The plan contains the VPC, **one internet gateway, two public subnets and one NAT gateway** (for
outbound traffic), the private subnets, Aurora, Redis, the internal load balancer, the HTTP API +
VPC link, the ECS cluster and services, the Prometheus sidecar in every API task, the Amazon
Managed Prometheus workspace, the Grafana container, Amplify and the bastion.

It does **not** contain CloudFront, WAF, VPC endpoints or anything in `us-east-1`. If it does, you
are running an older copy of `iac/` – copy these files over yours.

If you see **Error**, copy the message: it names the file and line (see Appendix B).

```bash
terraform apply -parallelism=2 tfplan
cd ../..
```

Rules while it runs: **do not press Ctrl+C**, do not open a second terminal running Terraform, and
keep your laptop awake (Aurora alone takes ~11 minutes; the NAT gateway adds ~2). Then save the tag
in the settings:

```bash
sed -i "s/^image_tag .*/image_tag = \"$TAG\"/" iac/terraform.tfvars
git add -A && git commit -m "Set image tag" && git push
```

On macOS use `sed -i ''` instead of `sed -i`.

Expect: in the AWS console, **ECS → Clusters → docvault-prod-cluster** shows **6 services**. Some
may show *failing/restarting* for the first minute – that is normal (the cluster is still creating
its first tables, see step 9).

> If a service cannot pull its image, the tasks are not reaching the internet. Check
> **VPC → Route tables → docvault-prod-private** has a `0.0.0.0/0` route to the NAT gateway, and
> **VPC → NAT gateways** shows it *Available*.

---

## 9. Start everything (the services create the database themselves)

There is **no migration task, no `db-migrate` image and no `run-migrations.sh`**. Every API image
carries `/srv/schema.sql` (a copy of `backend/mysql.sql`). The first task that reaches Aurora
applies it, records a `schema_ready` marker, and every later task finds the schema already there.
A MySQL advisory lock keeps tasks that start at the same time from racing, so it is safe to run the
whole stack – or restart it – at any time.

```bash
for s in user-service document-service content-service admin-service admin-web grafana; do
  scripts/deploy-service.sh $s $TAG
done
# each ends with: <service> is healthy on a1b2c3d4e5f6
```

Watch it happen (the first line appears about a minute after the first task starts):

```bash
aws logs tail /docvault/prod/admin-service --since 10m --follow
# database schema applied (NNN statements)
# admin bootstrap complete
```

`admin-service` bootstraps in a **background thread** and retries every 10 s, so a slow or briefly
unavailable database never puts the task in a restart loop (its `/healthz` answers immediately and
`/health` reports the database state). The same split keeps a database failover from making the load
balancer mark every task unhealthy.

The services connect with the cluster's **master user** (`dbadmin`); its password comes from the
RDS-managed secret Terraform created. There is no second database user to create.

> Keeping your own database dump? Restore it **before** the first service start, or into a running
> stack, whenever you like: the bootstrap only creates tables and seed rows that are missing, so it
> never overwrites your data.

---

## 10. Publish the website (Amplify)

```bash
APP=$(cd iac && terraform output -raw app_url)
echo $APP                       # https://main.d1234abcd.amplifyapp.com

(cd frontend && npm ci && npm run build)
scripts/deploy-frontend.sh frontend/dist first
scripts/smoke-test.sh "$APP"
# ok SPA index (200) · ok content-service via API (200) · ok user-service via API (200)
# ok admin API is NOT public (403) · smoke test passed
```

The `/api/*` calls in that smoke test prove the Amplify rewrite reaches API Gateway, which reaches
the internal load balancer. Open `$APP` in your browser: you see the DocVault home page.

Only the **user website** is on Amplify. The admin console was already deployed in step 9 as a
container.

---

## 11. Email (Amazon SES) – needed for sign-in codes

DocVault emails a code at every sign-in. New AWS accounts start in a **sandbox**.

1. **Verify the sender.** AWS emailed `admin_email` ("Amazon Web Services – Email Address Verification
   Request"). Click the link. Check: **SES → Identities → Verified** (region `ap-south-1`).
2. **While in the sandbox,** verify every test user's email too (**SES → Identities → Create identity
   → Email address**).
3. **Leave the sandbox:** **SES → Account dashboard → Request production access** (type *Transactional*,
   your site URL; describe: *"sign-in codes, password resets and document-expiry reminders to
   registered users; bounces and complaints are handled"*). Takes up to ~24 h.
4. Test: sign up on `$APP` and check the code email arrives (also check spam).

The tasks send SMTP on port 587 **out through the NAT gateway** (no VPC endpoint is needed). The SMTP
username/password are created by Terraform in the secret `docvault/prod/smtp` – you do **not** type
them anywhere.

---

## 12. Open the private admin console and Grafana

Neither is on the internet. You open them through a **tunnel** from your computer (through the small
`docvault-prod-bastion` EC2 instance, which is part of the stack – if your account cannot launch EC2
instances see Appendix B, `enable_bastion`).

**Get the first admin password** (generated by Terraform):

```bash
aws secretsmanager get-secret-value --secret-id docvault/prod/app --query SecretString --output text | jq -r .ADMIN_PASSWORD
```

**Open the tunnel** (leave this window open while you work):

```bash
scripts/admin-tunnel.sh
# [..] tunnel: http://localhost:8443  ->  admin-web.docvault-prod.internal:80  (Ctrl+C to stop)
# Starting session ... Port 8443 opened ... Waiting for connections...
```

Now in your browser:

- **Admin console:** `http://localhost:8443/admin/login` → email = your `admin_email`, password = the
  one above. **Change it right away.**
- **Grafana:** `http://localhost:8443/grafana/` → user `admin`, password:
  ```bash
  aws secretsmanager get-secret-value --secret-id docvault/prod/grafana --query SecretString --output text | jq -r .GRAFANA_ADMIN_PASSWORD
  ```
  The dashboard **DocVault → DocVault services** is already there (requests, errors, latency per
  service). Grafana queries Amazon Managed Prometheus with the task role, and the datasource and
  dashboards are baked into the image, so nothing is downloaded at runtime.

Close the tunnel with **Ctrl+C**. If it says the server is not "Online" yet, wait 2–3 minutes and run
it again (the bastion reaches Session Manager through the NAT gateway).

**Let another admin use the tunnel:** attach this policy to their IAM user (they also need steps 1–2
on their computer):

```bash
POLICY=$(cd iac && terraform output -raw admin_tunnel_policy_arn)
aws iam attach-user-policy --user-name THEIR-IAM-USER --policy-arn $POLICY
```

---

## 13. Connect GitHub Actions (automatic deployments)

One command creates a CI user with an access key and stores it in your repo secrets (never shown):

```bash
scripts/create-ci-user.sh YOUR-USERNAME/docvault-old
# stored AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_REGION in YOUR-USERNAME/docvault-old
```

Add two settings:

```bash
gh variable set TF_STATE_BUCKET   --repo YOUR-USERNAME/docvault-old --body docvault-terraform-state-123456789012
gh variable set CURRENT_IMAGE_TAG --repo YOUR-USERNAME/docvault-old --body $TAG
```

Check: GitHub → **Settings → Secrets and variables → Actions** lists the two secrets and three
variables.

*(Optional)* Approval gates: **Settings → Environments** → create `production` and `infra` → tick
**Required reviewers** → add yourself. Without this, deployments run without asking.

> ⚠️ This key has **AdministratorAccess**. Protect the `main` branch (Settings → Branches → require
> pull requests) and rotate the key every 90 days by running the same script again.

---

## 14. Day-to-day: how you deploy

| You change… | Do this | What happens |
|---|---|---|
| `backend/**` (APIs, admin API, Prometheus sidecar, Grafana dashboards), `admin/**` (admin console) or `scripts/**` | `git push` to `main` → workflow **Deploy backend** | tests → build 7 images → security scan → all services rolled in parallel → smoke test. A failure puts updated services back automatically. |
| `frontend/**` (user website) | `git push` → workflow **Deploy website** | build → Amplify → check the site **and** `/api/*` → auto-restore on failure |
| `iac/**` (infrastructure) | `git push`, then **Actions → Infrastructure → Run workflow** | shows a plan, applies after your approval |

The admin console code lives in `admin/` and is built into the `admin-web` image. After changing
it, run **Actions → Deploy backend** (it rebuilds all images). Grafana dashboards live in
`backend/grafana/dashboards/` and the Prometheus scrape/remote-write config in
`backend/prometheus/`; both roll out with **Deploy backend**, because each API task carries its own
sidecar.

After a Terraform change that edits server settings, run **Deploy backend** once so the servers pick
it up. Pull requests run **CI** (ruff, bandit, pip-audit, the backend tests, both frontend builds,
`terraform validate`, shellcheck and a Trivy scan of every image).

**One service, or one version, without a full pipeline.** These do exactly what the workflows do
(the workflows call the same scripts), and they take a minute instead of a full build:

```bash
scripts/deploy-service.sh user-service $TAG                 # roll one service forward
scripts/rollback-service.sh user-service previous           # its last known good version
scripts/rollback-service.sh document-service a1b2c3d4e5f6   # one exact version
scripts/rollback-service.sh all previous                    # every service
scripts/rollback-frontend.sh previous                       # the website
```

Through CI instead: **Actions → Deploy backend → Run workflow** with
`services = user-service document-service` (default: all), or **Actions → Rollback backend → Run
workflow** with `component = user-service` and `target = previous` / an exact 12-character tag.

The deploy job rolls every selected service at the same time, so it lasts as long as the slowest
rollout rather than their total. Work that is already done is skipped: an image whose commit tag
is already in ECR is not rebuilt, rescanned or pushed, and a service already running that tag on
the newest task definition is left alone (it is also left out of the automatic rollback). Setting
`wait = false` on **Deploy backend** registers the new task definitions and hands the rollouts to
ECS, then finishes immediately; that mode spends no runner time waiting, but it skips the smoke
test and the automatic rollback, so a broken release shows up only through the ECS console and the
circuit breaker.

---

## 15. Roll back a bad release

Automatic: ECS cancels a release whose containers are unhealthy; the pipeline restores services if
the smoke test fails.

Manual, and split by side so a bad backend release and a bad website build are undone
independently:

- **Actions → Rollback backend → Run workflow** → `component` = `all` (every service, in deploy
  order) or one service; `target` = `previous` (the last good version) or a specific 12-character
  tag. Runs in the `deploy-backend` concurrency group, so it cannot overlap a rollout, and ends with
  the full smoke test.
- **Actions → Rollback website → Run workflow** → `version` = `previous` or a specific 12-character
  build; it re-uploads that zip to Amplify, then checks the site and the `/api` rewrite. Runs in the
  `deploy-frontend` group, independent of ECS.

From your terminal:

```bash
scripts/rollback-service.sh all previous
scripts/rollback-frontend.sh previous
```

The **database is not rolled back by code.** Keep database changes backwards-compatible (add first,
remove one release later). To recover data: restore Aurora to a point in time (kept 14 days) or an
older file version from S3 (versioning is on).

---

## 16. Add your own domain later (optional)

Amplify issues and renews the certificate itself; there is no CloudFront distribution and nothing to
create in `us-east-1`.

1. Buy the domain (example `docvault-app.com`).
2. AWS console → **Route 53 → Hosted zones → Create hosted zone** (public). Copy its four name servers
   to your registrar. Wait for it: `dig NS docvault-app.com +short`
3. In `iac/terraform.tfvars` set **both** (the second is the zone, the first is inside it):
   ```hcl
   domain_name      = "docvault-app.com"     # or app.docvault-app.com
   hosted_zone_name = "docvault-app.com"
   ```
4. `git push`, then **Actions → Infrastructure → Run workflow** (approve). Terraform adds the Amplify
   domain association; Amplify creates the validation and traffic records in your zone.
5. Run **Deploy backend** and **Deploy website** once, so `FRONTEND_BASE_URL`, CORS and emailed links
   use the new address.
6. Check **Amplify → Hosting → Domain management**: the domain shows **Available** (the first issue
   can take ~15 minutes). If it stays *Pending verification*, copy the CNAME shown there into Route 53
   by hand.

You do not edit anything in GitHub; the workflows read the current address from AWS.

---

## 17. Before real users arrive (checklist)

- [ ] SES out of the sandbox (step 11).
- [ ] Admin and Grafana passwords changed (step 12).
- [ ] **Back up the document encryption key offline** (password manager). If it is lost, every stored
      document is **permanently unreadable**:
  ```bash
  aws secretsmanager get-secret-value --secret-id docvault/prod/app --query SecretString --output text | jq -r .DOCUMENT_ENCRYPTION_KEY
  ```
- [ ] Alarm emails: click **Confirm** in the "Subscription Confirmation" email AWS sent to `alarm_email`.
- [ ] Sign in once and check the recorded IP is **yours**, not an AWS address. If it is AWS's, change
      `trusted_proxy_hops` in `terraform.tfvars` from `3` to `2` or `4`, apply, and run **Deploy backend**.
      (`3` = Amplify edge, API Gateway and the load balancer each append one `X-Forwarded-For` entry;
      the app reads the client address from the right, so a spoofed header is ignored. The admin
      console sits behind one proxy, so `admin-service` uses `1`.)
- [ ] Uploads are limited to **9 MB** (API Gateway allows 10 MB at most; `max_upload_mb` in
      `terraform.tfvars` drives the app's own limit).
- [ ] API Gateway throttling (`api_throttle_rate` / `api_throttle_burst`) and the app's own per-IP
      limits are the abuse protection. There is no WAF; if you want one later, attach a **REGIONAL**
      web ACL to the internal load balancer (a CloudFront-scope WAF cannot be used without a
      CloudFront distribution).

---

## Appendix A – You already applied an older revision

Every resource now lives inside a **module** under `iac/modules/`. A state file written by the older
flat layout stores those resources at the top level, so a plan would replace them – for Aurora that
means destroying the cluster and its data. Move the addresses **in place** first; nothing is created
or destroyed:

```bash
cd iac
terraform init -backend-config="bucket=docvault-terraform-state-123456789012"
terraform state list > /tmp/docvault-state.txt
cd ..
scripts/state-to-modules.sh                 # prints the `terraform state mv` commands
scripts/state-to-modules.sh --apply         # runs them
```

Only top-level addresses are touched: resources already under `module.*` and data sources are left
alone, and an address declared in more than one module is reported instead of guessed. Check the
result before planning:

```bash
cd iac && terraform plan -var-file=terraform.tfvars -var image_tag=$TAG | tail -5
```

The plan may still **delete** things the old revision created and the modular stack no longer wants –
CloudFront distribution, WAF web ACL, VPC endpoints, the `db-migrate` repository and its task
definition, and the `docvault/prod/database` secret – and **add** the internet gateway, public
subnets, the NAT gateway and its elastic IP. That is expected; it is the same change the other copy
of this project made. What the plan must **not** do is replace Aurora, the S3 buckets or the Amplify
app: if it does, stop and read the plan output before confirming.

Then continue at **step 9**. Your tables and data stay exactly as they are: the startup bootstrap
creates only what is missing and never touches a table that already holds rows. The old
`docvault_app` MySQL user stays in the database; drop it once nothing uses it:

```sql
DROP USER IF EXISTS 'docvault_app'@'%';
```

---

## Appendix B – Troubleshooting (errors people actually hit)

| What you see | What it means / what to do |
|---|---|
| `Your account must be verified before you can add new CloudFront resources` | You are running an older copy of the project. This version creates no CloudFront distribution. Copy the new `iac/` files and redo Appendix A. |
| `Value for undeclared variable … enable_cloudfront` (or `enable_waf`, `waf_rate_limit`) | Old lines in `terraform.tfvars`. Delete them. |
| `jq : The term 'jq' is not recognized` (PowerShell) | Wrong terminal. Open **Git Bash** (or WSL) and install jq as in step 1. |
| `Warning: Applied changes may be incomplete … -target` | Normal after step 6. Not an error. |
| `Invalid target … module.ecr` | You are running an older flat `iac/`. The registries live in `module.ecr` now. |
| `Amplify: CreateApp … Rate exceeded` | AWS is throttling Amplify on a new account. Test with `aws amplify create-app --name test-delete-me --region ap-south-1`. If it works, delete the test app and re-run apply with `-parallelism=1`. If it fails too: **console → Amplify → Create new app → Deploy without Git provider** named exactly `docvault-prod-web`, then import it: `terraform import -var-file=terraform.tfvars -var image_tag=$TAG module.amplify.aws_amplify_app.web <app id>` (and `module.amplify.aws_amplify_branch.main <app id>/main`); or open an AWS Support case ("Account and billing") asking to lift the Amplify `CreateApp` throttle. |
| `AddressLimitExceeded` / `Elastic IP … limit` when the NAT gateway is created | New accounts allow 5 elastic IPs. Release unused ones: `aws ec2 describe-addresses --query 'Addresses[].[AllocationId,AssociationId]' --output text`, then `aws ec2 release-address --allocation-id <id>` for unassociated ones, and re-apply. |
| `EntityAlreadyExists: Role with name docvault-prod-… already exists` | A previous interrupted apply created it but Terraform did not record it. Import it: `terraform import -var-file=terraform.tfvars -var image_tag=$TAG module.iam.aws_iam_role.execution docvault-prod-ecs-execution` (find the exact address in `iac/modules/iam/main.tf`). Never run two Terraform commands at once; never press Ctrl+C during apply. |
| `Resource already managed by Terraform` while running `state-to-modules.sh --apply` | That address was already moved. Re-run without `--apply` and skip the lines that fail. |
| A service keeps restarting, logs mention `CannotPullContainerError` or `no space`/timeout | The tasks are not reaching the internet. Check **VPC → NAT gateways** is *Available* and **Route tables → docvault-prod-private** has `0.0.0.0/0 → nat-…`. Re-apply if it is missing. |
| A service restarts, logs mention `SecretAccess`, `logs:` or `S3 … AccessDenied` | The task cannot reach AWS APIs. Same NAT check as above. |
| `tag invalid: The image tag … already exists` | Registry tags cannot be overwritten. `bootstrap-images.sh` skips existing images; use a new commit for new code. |
| Script error mentioning `C:/Program Files/Git/docvault/...` | Git Bash rewrites `/paths`. The scripts already turn this off; if you typed an `aws ssm` command yourself put `MSYS_NO_PATHCONV=1` in front. |
| `jq: command not found` / `zip` missing | Install jq (step 1). The website script falls back to Python when `zip` is missing. |
| `Docker is not running` | Start Docker Desktop and wait until it says "running". |
| `admin-tunnel.sh`: "Session Manager plugin is not installed" | Step 1, last row. Close and reopen the terminal afterwards. |
| `admin-tunnel.sh`: "bastion … is not Online" | Wait 2–3 minutes after `terraform apply`. Still failing? **EC2 → the `docvault-prod-bastion` instance** must be *running* and able to reach Session Manager through the NAT gateway. |
| `terraform apply` fails creating the EC2 instance (`InvalidParameterValue`, `not eligible`, `VcpuLimitExceeded`, or a free-plan message) | New/free AWS accounts may forbid launching EC2 at all. The bastion is `t3.micro` with the x86_64 AMI (free-tier eligible). If your account still refuses, set `enable_bastion = false` in `terraform.tfvars` and apply: the website, APIs and database still deploy, only the private admin tunnel is unavailable until you enable it again. |
| `admin-service` restarts; logs say `Table 'docvault.admin_roles' doesn't exist`, `Access denied for user 'docvault_app'`, or the admin console has no login | You are running a mix of old and new pieces. Apply Terraform (the services switch to the master user), then run **Deploy backend** so the new images – which create the schema at startup – are running. |
| Logs say `schema file /srv/schema.sql not found` | The image predates the schema bootstrap. Rebuild it (**Deploy backend**) – every API image must contain `/srv/schema.sql`. |
| Logs say `database schema applied (0 statements)` | The image's `mysql.sql` is empty or missing its tables. Rebuild it with the current `backend/mysql.sql`. |
| `docvault/prod/database` secret not found after an upgrade | Expected: Terraform removes it because the services now read the RDS-managed master secret. Old tasks still using it are replaced by the rolling deploy. |
| `AccessDeniedException … ssm:StartSession` | Your IAM user lacks the tunnel policy (step 12, last box). |
| Tunnel opens but the page shows `502 Bad Gateway` | `admin-service` or `admin-web` is not healthy yet. `aws logs tail /docvault/prod/admin-service --since 10m` and re-run step 9. |
| Grafana shows "No data" | Check the `prometheus` container in the task: `aws logs tail /docvault/prod/user-service --log-stream-name-prefix prometheus --since 10m`. It needs `AMP_REMOTE_WRITE_URL` (from the workspace) and its task role; a missing datasource URL in Grafana means `AMP_QUERY_URL` was not injected. Re-apply and run **Deploy backend**. |
| The site loads but every `/api/...` returns 403 with `{"detail":"Forbidden"}` | The request reached the load balancer but matched no path rule (or the path is `/api/admin/*`, which is private by design). Check the URL starts with `/api/` and that the service is healthy. |
| `/api/...` returns 404 with `Not Found` (API Gateway style) | The Amplify rewrite is missing. Check **Amplify → App settings → Rewrites and redirects** lists `/api/<*>` → `https://<api id>.execute-api.ap-south-1.amazonaws.com/api/<*>`. Re-apply Terraform if it is gone. |
| No sign-in email | SES still in the sandbox or the address is not verified (step 11). Log lines show `email delivery failed`. |
| Upload fails with 413 | The file is bigger than 9 MB. |
| `terraform plan` shows an Error | The message names the file and line. Copy it exactly when asking for help. |

---

## Appendix C – Cheaper test setup, and removing everything

`iac/terraform.tfvars` already ships with testing values:

```hcl
db_instance_class          = "db.r6g.large"
db_instance_count          = 1
redis_node_type           = "cache.t3.micro"
enable_dr                 = false
enable_deletion_protection = false
```

(`db.t4g.medium` looks cheaper but is orderable in `ap-south-1a` only for Aurora MySQL 3.08.2, and
that AZ often has no capacity – RDS then sits in `insufficient-capacity` for ~20–40 minutes before
the apply fails. `db.r6g.large` is orderable in `ap-south-1a/b/c`. `db.t3.medium` is the cheaper
fallback if you want to try the smaller tier again. `cache.t3.micro` is used for Redis because
`cache.t4g.micro` is regularly out of capacity in `ap-south-1a/1b`: the replication group then fails
with `unexpected state 'create-failed'` and, in the ElastiCache event history, `… does not have
sufficient capacity`. Both types have 0.5 GiB and support Multi-AZ.)

Lower capacity and availability, and nothing that blocks a teardown. The load balancer and the NAT
gateway still cost money while the stack exists, and the Managed Prometheus workspace keeps its
per-series cost. For production, raise the instance sizes and set
`enable_deletion_protection = true`.

To delete the stack and stop all charges:

```bash
cd iac
terraform destroy -var-file=terraform.tfvars
```

**Nothing has to be removed by hand beforehand.** A full teardown of this stack (187 resources) completes
in one run, and the usual destroy blockers are already handled in the modules:

| Would normally block a destroy | How this stack avoids it |
| --- | --- |
| ECR repositories still holding images (IMMUTABLE tags cannot be overwritten) | `force_delete = !var.enable_deletion_protection` → `true`, so Terraform empties each of the 7 repositories and deletes it |
| Versioned S3 buckets with objects and delete markers | `force_destroy = true` on the documents and frontend-artifacts buckets |
| Secrets Manager recovery window (`… already scheduled for deletion`) | `recovery_window_in_days = 0`, so the secrets are deleted immediately |
| ALB / Aurora / Redis deletion protection, final DB snapshot | `enable_deletion_protection = false` → no protection and `skip_final_snapshot = true` |
| Amplify app + branch, HTTP API + VPC link, NAT gateway + elastic IP, bastion, Prometheus workspace | deleted by Terraform in dependency order |

If you previously applied with protection on, turn it off with one apply first, then destroy:

```bash
terraform apply -var-file=terraform.tfvars -var enable_deletion_protection=false
terraform destroy -var-file=terraform.tfvars -var enable_deletion_protection=false
```

For a real production account, apply with `-var enable_deletion_protection=true` instead: the ALB and
database then refuse to be deleted by accident, a final Aurora snapshot is kept, and deleted secrets
stay recoverable for 7 days (destroying then needs protection turned off first, which is the point).

### What `terraform destroy` does not delete

These are created outside Terraform (or by AWS on the stack's behalf) and have to be removed by hand.
On Windows, run `export MSYS_NO_PATHCONV=1` first, otherwise Git Bash rewrites the `/aws/...` paths.

1. **CloudWatch log groups AWS created for the stack** (Amplify access logs, ECS Container Insights,
   Aurora logs). They cost nothing measurable but keep the account tidy:

   ```bash
   aws logs describe-log-groups --query 'logGroups[].logGroupName' --output text | tr '\t' '\n' | grep docvault
   aws logs delete-log-group --log-group-name /aws/rds/cluster/docvault-prod-aurora/error   # repeat per name
   ```

2. **IAM roles from earlier deployments.** Roles such as `docvault-prod-user-api-task`,
   `docvault-prod-maintenance` or `AmplifyGen3Execution-docvault-prod-*` are not in the current state,
   so the destroy ignores them. Detach their policies, then delete them:

   ```bash
   for r in $(aws iam list-roles --query 'Roles[?contains(RoleName,`docvault`)].RoleName' --output text); do
     for p in $(aws iam list-attached-role-policies --role-name "$r" --query 'AttachedPolicies[].PolicyArn' --output text); do
       aws iam detach-role-policy --role-name "$r" --policy-arn "$p"
     done
     for p in $(aws iam list-role-policies --role-name "$r" --query 'PolicyNames[]' --output text); do
       aws iam delete-role-policy --role-name "$r" --policy-name "$p"
     done
     aws iam delete-role --role-name "$r"
   done
   ```

   If one is reported as attached to an instance profile, remove it from the profile first
   (`aws iam remove-role-from-instance-profile --instance-profile-name <profile> --role-name "$r"`).

3. **KMS keys.** They cannot be deleted on the spot: the destroy only schedules them. The aliases
   disappear immediately, the keys stay listed by `aws kms list-keys` in `PendingDeletion` for 30 days
   and then vanish on their own. To shorten that to the 7-day minimum:

   ```bash
   aws kms schedule-key-deletion --key-id <key id> --pending-window-in-days 7
   ```

4. **ECS task definition revisions** stay registered as INACTIVE after the services are deleted. They
   cost nothing and cannot be removed, only deregistered.

5. **The Terraform state bucket.** It has no `force_destroy` (deleting it by accident would throw away
   the state of a live stack), so it must be emptied — every version and delete marker — before the
   backend stack can be destroyed:

   ```bash
   BUCKET=docvault-terraform-state-$(aws sts get-caller-identity --query Account --output text)
   aws s3 rm "s3://$BUCKET" --recursive
   aws s3api delete-objects --bucket "$BUCKET" --delete \
     "$(aws s3api list-object-versions --bucket "$BUCKET" --query '{Objects: Versions[].{Key:Key,VersionId:VersionId}}' --output json)"
   aws s3api delete-objects --bucket "$BUCKET" --delete \
     "$(aws s3api list-object-versions --bucket "$BUCKET" --query '{Objects: DeleteMarkers[].{Key:Key,VersionId:VersionId}}' --output json)"
   cd iac/backend
   terraform destroy
   ```

   Repeat the two `delete-objects` calls until the listing prints no `Versions`/`DeleteMarkers`, then
   destroy. Only do this once the application stack is gone: the bucket holds its state.

6. **The CI user**, if you created one:

   ```bash
   aws iam delete-access-key --user-name docvault-prod-github --access-key-id <id from create-ci-user output>
   aws iam detach-user-policy --user-name docvault-prod-github --policy-arn <attached policy arn>
   aws iam delete-user --user-name docvault-prod-github
   ```

To confirm the account is empty (all of these should print nothing):

```bash
aws ecr describe-repositories --query 'repositories[].repositoryName' --output text
aws s3api list-buckets --query 'Buckets[?starts_with(Name,`docvault`)].Name' --output text
aws rds describe-db-clusters --query 'DBClusters[].DBClusterIdentifier' --output text
aws elasticache describe-replication-groups --query 'ReplicationGroups[].ReplicationGroupId' --output text
aws secretsmanager list-secrets --query 'SecretList[].Name' --output text
aws ec2 describe-vpcs --filters "Name=tag:Project,Values=docvault" --query 'Vpcs[].VpcId' --output text
aws iam list-roles --query 'Roles[?contains(RoleName,`docvault`)].RoleName' --output text
```
