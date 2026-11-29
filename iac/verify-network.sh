#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Fast post-apply verification of the DocVault network, ECR pull path, IAM
# permissions and ECS services.
#
# It only reads from the AWS API (no SSH, no SSM session, no Docker) and runs
# in a few seconds. Use it after every `IaC Deploy` and before blaming the app
# for a task that will not start.
#
#   bash iac/verify-network.sh
#   bash iac/verify-network.sh --region ap-south-1 --prefix docvault-prod
#
# Exit code 0 means every required check passed (warnings allowed). Exit code 1
# means at least one hard failure, and each failure prints the reason.
#
# AWS credentials: the same administrator identity you use for Terraform.
# ---------------------------------------------------------------------------
set -uo pipefail

REGION="${AWS_REGION:-ap-south-1}"
PREFIX="docvault-prod"
ECR_PREFIX="docvault"
VPC_CIDR="10.40.0.0/16"

usage() {
  cat <<'USAGE'
Usage: iac/verify-network.sh [options]

  --region NAME       AWS region (default: ap-south-1 or $AWS_REGION)
  --prefix NAME       Resource prefix (default: docvault-prod)
  --ecr-prefix NAME   ECR repository prefix (default: docvault)
  -h, --help          Show this help
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --region) REGION="$2"; shift 2 ;;
    --prefix) PREFIX="$2"; shift 2 ;;
    --ecr-prefix) ECR_PREFIX="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown option: $1 (use --help)" >&2; exit 2 ;;
  esac
done

command -v aws >/dev/null 2>&1 || { echo "error: the AWS CLI is required" >&2; exit 2; }

PASS=0
FAIL=0
WARN=0

ok()   { printf '  \033[32mOK\033[0m    %s\n' "$1"; PASS=$((PASS + 1)); }
bad()  { printf '  \033[31mFAIL\033[0m  %s\n' "$1"; FAIL=$((FAIL + 1)); }
warn() { printf '  \033[33mWARN\033[0m  %s\n' "$1"; WARN=$((WARN + 1)); }
section() { printf '\n%s\n' "$1"; }

awsq() { aws --region "$REGION" "$@"; }

# A rule dump is tab-separated: FromPort, ToPort, Protocol, GroupId/Cidr.
rule() { printf '%s\t%s\t%s\t%s' "$1" "$2" "$3" "$4"; }

has_rule() { grep -qF "$2" <<<"$1"; }

echo "DocVault verification: region=$REGION prefix=$PREFIX"
ACCOUNT_ID=$(awsq sts get-caller-identity --query Account --output text 2>/dev/null)
[[ -n "$ACCOUNT_ID" && "$ACCOUNT_ID" != "None" ]] || { echo "error: cannot read AWS credentials" >&2; exit 2; }

# ---------------------------------------------------------------------------
section "VPC and DNS"
VPC=$(awsq ec2 describe-vpcs --filters "Name=tag:Name,Values=$PREFIX" \
  --query 'Vpcs[0].VpcId' --output text 2>/dev/null)
if [[ -z "$VPC" || "$VPC" == "None" ]]; then
  bad "no VPC tagged Name=$PREFIX (has the stack been applied?)"
  echo
  echo "Stopping: nothing else can be checked without the VPC."
  exit 1
fi
ok "VPC $VPC found"

for attribute in enableDnsSupport enableDnsHostnames; do
  value=$(awsq ec2 describe-vpc-attribute --vpc-id "$VPC" --attribute "$attribute" \
    --output text 2>/dev/null)
  case "$value" in
    *True*|*true*) ok "VPC attribute $attribute is enabled" ;;
    *) bad "VPC attribute $attribute is disabled (ECR/Secrets DNS will fail)" ;;
  esac
done

PRIVATE_SUBNETS=$(awsq ec2 describe-subnets \
  --filters "Name=vpc-id,Values=$VPC" "Name=tag:Name,Values=${PREFIX}-private-*" \
  --query 'length(Subnets)' --output text 2>/dev/null)
if [[ "$PRIVATE_SUBNETS" =~ ^[0-9]+$ ]] && (( PRIVATE_SUBNETS >= 2 )); then
  ok "$PRIVATE_SUBNETS private subnets found"
else
  bad "expected at least 2 private subnets, found: ${PRIVATE_SUBNETS:-none}"
fi

# ---------------------------------------------------------------------------
section "Private routing (no NAT, no internet gateway)"
ROUTES=$(awsq ec2 describe-route-tables --filters "Name=vpc-id,Values=$VPC" \
  --query 'RouteTables[].Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId]' --output text 2>/dev/null)
if grep -qE '(igw-|nat-)' <<<"$ROUTES"; then
  bad "a route points at an internet or NAT gateway; this stack is meant to be fully private"
else
  ok "no NAT or internet gateway routes"
fi

# ---------------------------------------------------------------------------
section "VPC endpoints (ECR pull, secrets, SES, SSM)"
ENDPOINTS=$(awsq ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC" \
  --query 'VpcEndpoints[].[ServiceName,VpcEndpointType,State,PrivateDnsEnabled]' --output text 2>/dev/null)

for service in ecr.api ecr.dkr secretsmanager email-smtp ssm ec2messages ssmmessages; do
  if grep -qE "\.${service}[[:space:]]+Interface[[:space:]]+available[[:space:]]+True" <<<"$ENDPOINTS"; then
    ok "interface endpoint $service is available with private DNS"
  else
    bad "interface endpoint $service is missing, unavailable, or has private DNS off"
  fi
done

if grep -qE '\.s3[[:space:]]+Gateway[[:space:]]+available' <<<"$ENDPOINTS"; then
  ok "S3 gateway endpoint is available"
else
  bad "S3 gateway endpoint is missing or unavailable (image layers cannot download)"
fi

S3_ROUTE_TABLES=$(awsq ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC" \
  "Name=service-name,Values=com.amazonaws.${REGION}.s3" \
  --query 'VpcEndpoints[0].RouteTableIds' --output text 2>/dev/null)
if [[ -n "$S3_ROUTE_TABLES" && "$S3_ROUTE_TABLES" != "None" ]]; then
  ok "S3 gateway endpoint is associated with private route tables"
else
  bad "S3 gateway endpoint has no route table association"
fi

# ---------------------------------------------------------------------------
section "Security groups"
sg_id() {
  awsq ec2 describe-security-groups \
    --filters "Name=vpc-id,Values=$VPC" "Name=group-name,Values=$1" \
    --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null
}
TASKS_SG=$(sg_id "${PREFIX}-tasks")
ALB_SG=$(sg_id "${PREFIX}-alb")
MAINT_SG=$(sg_id "${PREFIX}-maintenance")
REDIS_SG=$(sg_id "${PREFIX}-redis")
DB_SG=$(sg_id "${PREFIX}-database")
VPC_LINK_SG=$(sg_id "${PREFIX}-vpc-link")
ENDPOINTS_SG=$(sg_id "${PREFIX}-endpoints")

for pair in "tasks:$TASKS_SG" "alb:$ALB_SG" "maintenance:$MAINT_SG" \
  "redis:$REDIS_SG" "database:$DB_SG" "vpc-link:$VPC_LINK_SG" "endpoints:$ENDPOINTS_SG"; do
  name=${pair%%:*}
  id=${pair#*:}
  if [[ -n "$id" && "$id" != "None" ]]; then
    ok "security group $name exists ($id)"
  else
    bad "security group $name is missing"
  fi
done

if [[ -n "$TASKS_SG" && "$TASKS_SG" != "None" ]]; then
  INGRESS_GROUPS=$(awsq ec2 describe-security-groups --group-ids "$TASKS_SG" \
    --query 'SecurityGroups[0].IpPermissions[].[FromPort,ToPort,IpProtocol,UserIdGroupPairs[0].GroupId]' \
    --output text 2>/dev/null)
  INGRESS_CIDRS=$(awsq ec2 describe-security-groups --group-ids "$TASKS_SG" \
    --query 'SecurityGroups[0].IpPermissions[].[FromPort,ToPort,IpProtocol,CidrIp]' \
    --output text 2>/dev/null)
  EGRESS_GROUPS=$(awsq ec2 describe-security-groups --group-ids "$TASKS_SG" \
    --query 'SecurityGroups[0].IpPermissionsEgress[].[FromPort,ToPort,IpProtocol,UserIdGroupPairs[0].GroupId]' \
    --output text 2>/dev/null)
  EGRESS_CIDRS=$(awsq ec2 describe-security-groups --group-ids "$TASKS_SG" \
    --query 'SecurityGroups[0].IpPermissionsEgress[].[FromPort,ToPort,IpProtocol,CidrIp]' \
    --output text 2>/dev/null)

  for expected in \
    "8000 ALB API traffic" \
    "80 ALB admin console" \
    "3000 ALB Grafana"; do
    set -- $expected
    port=$1
    if has_rule "$INGRESS_GROUPS" "$(rule "$port" "$port" tcp "$ALB_SG")"; then
      ok "task ingress $port from the ALB"
    else
      bad "task ingress $port from the ALB is missing"
    fi
  done

  if has_rule "$INGRESS_GROUPS" "$(rule 8000 8000 tcp "$TASKS_SG")"; then
    ok "task-to-task ingress on 8000 (Prometheus scrape, service calls)"
  else
    bad "task-to-task ingress on 8000 is missing"
  fi

  for expected in \
    "53 udp $VPC_CIDR DNS" \
    "443 tcp $VPC_CIDR AWS endpoints" \
    "587 tcp $VPC_CIDR SES SMTP"; do
    set -- $expected
    port=$1
    proto=$2
    cidr=$3
    if has_rule "$EGRESS_CIDRS" "$(rule "$port" "$port" "$proto" "$cidr")"; then
      ok "task egress $port/$proto to $cidr"
    else
      bad "task egress $port/$proto to $cidr is missing"
    fi
  done

  if has_rule "$EGRESS_GROUPS" "$(rule 3306 3306 tcp "$DB_SG")"; then
    ok "task egress 3306 to the database security group"
  else
    bad "task egress 3306 to the database security group is missing"
  fi

  if has_rule "$EGRESS_GROUPS" "$(rule 6379 6379 tcp "$REDIS_SG")"; then
    ok "task egress 6379 to the Redis security group"
  else
    bad "task egress 6379 to the Redis security group is missing"
  fi

  if has_rule "$EGRESS_GROUPS" "$(rule 8000 8000 tcp "$TASKS_SG")"; then
    ok "task-to-task egress on 8000"
  else
    bad "task-to-task egress on 8000 is missing"
  fi
fi

if [[ -n "$ALB_SG" && "$ALB_SG" != "None" && -n "$MAINT_SG" && "$MAINT_SG" != "None" ]]; then
  ALB_INGRESS=$(awsq ec2 describe-security-groups --group-ids "$ALB_SG" \
    --query 'SecurityGroups[0].IpPermissions[].[FromPort,ToPort,IpProtocol,UserIdGroupPairs[0].GroupId]' \
    --output text 2>/dev/null)

  if has_rule "$ALB_INGRESS" "$(rule 8080 8080 tcp "$MAINT_SG")"; then
    ok "admin console listener 8080 accepts only the maintenance instance"
  else
    bad "ALB ingress 8080 from the maintenance instance is missing"
  fi

  if has_rule "$ALB_INGRESS" "$(rule 3001 3001 tcp "$MAINT_SG")"; then
    ok "Grafana listener 3001 accepts only the maintenance instance"
  else
    bad "ALB ingress 3001 from the maintenance instance is missing"
  fi

  if [[ -n "$VPC_LINK_SG" && "$VPC_LINK_SG" != "None" ]]; then
    if has_rule "$ALB_INGRESS" "$(rule 80 80 tcp "$VPC_LINK_SG")"; then
      ok "API listener 80 accepts only the API Gateway VPC link"
    else
      bad "ALB ingress 80 from the VPC link is missing"
    fi
  fi

  MAINT_EGRESS=$(awsq ec2 describe-security-groups --group-ids "$MAINT_SG" \
    --query 'SecurityGroups[0].IpPermissionsEgress[].[FromPort,ToPort,IpProtocol,UserIdGroupPairs[0].GroupId]' \
    --output text 2>/dev/null)
  for port in 8080 3001; do
    if has_rule "$MAINT_EGRESS" "$(rule "$port" "$port" tcp "$ALB_SG")"; then
      ok "maintenance instance can tunnel to port $port"
    else
      bad "maintenance egress to ALB port $port is missing"
    fi
  done
fi

if [[ -n "$ENDPOINTS_SG" && "$ENDPOINTS_SG" != "None" ]]; then
  ENDPOINT_INGRESS=$(awsq ec2 describe-security-groups --group-ids "$ENDPOINTS_SG" \
    --query 'SecurityGroups[0].IpPermissions[].[FromPort,ToPort,IpProtocol,CidrIp]' \
    --output text 2>/dev/null)
  for port in 443 587; do
    if has_rule "$ENDPOINT_INGRESS" "$(rule "$port" "$port" tcp "$VPC_CIDR")"; then
      ok "endpoint security group accepts $port from the VPC"
    else
      bad "endpoint security group does not accept $port from the VPC"
    fi
  done
fi

# ---------------------------------------------------------------------------
section "IAM roles used by ECS (manual, outside Terraform)"
EXEC_ROLE="${PREFIX}-ecs-execution"
ATTACHED=$(awsq iam list-attached-role-policies --role-name "$EXEC_ROLE" \
  --query 'AttachedPolicies[].PolicyName' --output text 2>/dev/null)
if grep -qw 'AmazonECSTaskExecutionRolePolicy' <<<"$ATTACHED"; then
  ok "execution role has AmazonECSTaskExecutionRolePolicy (ECR pull)"
else
  bad "execution role is missing AmazonECSTaskExecutionRolePolicy (image pulls will fail)"
fi

INLINE=$(awsq iam list-role-policies --role-name "$EXEC_ROLE" \
  --query 'PolicyNames[]' --output text 2>/dev/null)
if grep -qw 'read-runtime-secrets' <<<"$INLINE"; then
  ok "execution role can read the runtime secret"
else
  bad "execution role has no read-runtime-secrets policy (secret injection will fail)"
fi

for service in content-api admin-api user-api document-api; do
  if awsq iam get-role --role-name "${PREFIX}-${service}-task" >/dev/null 2>&1; then
    ok "task role ${PREFIX}-${service}-task exists"
  else
    bad "task role ${PREFIX}-${service}-task is missing (run iac/iam/bootstrap.sh)"
  fi
done

# ---------------------------------------------------------------------------
section "Runtime secret keys"
SECRET_NAME="${PREFIX}/runtime"
SECRET_JSON=$(awsq secretsmanager get-secret-value --secret-id "$SECRET_NAME" \
  --query SecretString --output text 2>/dev/null)
if [[ -z "$SECRET_JSON" || "$SECRET_JSON" == "None" ]]; then
  bad "secret $SECRET_NAME is missing or unreadable"
else
  missing=""
  for key in database_password jwt_secret admin_api_key admin_email admin_password \
    document_encryption_key ses_smtp_username ses_smtp_password redis_password \
    grafana_admin_password; do
    grep -q "\"${key}\":" <<<"$SECRET_JSON" || missing="$missing $key"
  done
  if [[ -z "$missing" ]]; then
    ok "secret $SECRET_NAME has all ten runtime keys"
  else
    bad "secret $SECRET_NAME is missing keys:$missing"
  fi
fi

# ---------------------------------------------------------------------------
section "ECR repositories and images"
for repo in content-api admin-api user-api document-api admin-frontend prometheus grafana; do
  name="${ECR_PREFIX}-${repo}"
  uri=$(awsq ecr describe-repositories --repository-names "$name" \
    --query 'repositories[0].repositoryUri' --output text 2>/dev/null)
  if [[ -z "$uri" || "$uri" == "None" ]]; then
    bad "ECR repository $name is missing"
    continue
  fi
  if awsq ecr describe-images --repository-name "$name" --image-ids imageTag=latest \
    --query 'imageDetails[0].imageTags' --output text >/dev/null 2>&1; then
    ok "ECR $name has :latest (image pull can resolve)"
  else
    warn "ECR $name is empty; run its CI workflow before expecting the service to start"
  fi
done

# ---------------------------------------------------------------------------
section "ECS cluster, services and task definitions"
CLUSTER_STATUS=$(awsq ecs describe-clusters --clusters "$PREFIX" \
  --query 'clusters[0].status' --output text 2>/dev/null)
if [[ "$CLUSTER_STATUS" == "ACTIVE" ]]; then
  ok "ECS cluster $PREFIX is ACTIVE"
else
  bad "ECS cluster $PREFIX is missing or not ACTIVE"
fi

for service in content-api admin-api user-api document-api admin-ui monitoring; do
  state=$(awsq ecs describe-services --cluster "$PREFIX" --services "$service" \
    --query 'services[0].[status,runningCount,desiredCount]' --output text 2>/dev/null)
  if [[ -z "$state" || "$state" == "None"* ]]; then
    bad "ECS service $service is not provisioned"
    continue
  fi
  read -r status running desired <<<"$state"
  if [[ "$running" == "$desired" ]]; then
    ok "service $service is $running/$desired"
  else
    warn "service $service is $running/$desired (still starting, or cannot pull/start)"
  fi
done

for task in content-api admin-api user-api document-api admin-ui monitoring; do
  driver=$(awsq ecs describe-task-definition --task-definition "${PREFIX}-${task}" \
    --query 'taskDefinition.containerDefinitions[].logConfiguration.logDriver' --output text 2>/dev/null)
  if grep -qw 'awslogs' <<<"$driver"; then
    bad "task family ${PREFIX}-${task} still uses awslogs (CloudWatch should be gone)"
  else
    ok "task family ${PREFIX}-${task} has no CloudWatch log driver"
  fi
done

# ---------------------------------------------------------------------------
section "Internal load balancer listeners"
LB_ARN=$(awsq elbv2 describe-load-balancers --names "${PREFIX}-api" \
  --query 'LoadBalancers[0].LoadBalancerArn' --output text 2>/dev/null)
if [[ -z "$LB_ARN" || "$LB_ARN" == "None" ]]; then
  bad "load balancer ${PREFIX}-api is missing"
else
  PORTS=$(awsq elbv2 describe-listeners --load-balancer-arn "$LB_ARN" \
    --query 'Listeners[].Port' --output text 2>/dev/null)
  for port in 80 8080 3001; do
    if grep -qw -- "$port" <<<"$PORTS"; then
      ok "listener $port is present"
    else
      bad "listener $port is missing"
    fi
  done
fi

# ---------------------------------------------------------------------------
section "Service discovery names used by Prometheus and nginx"
NAMESPACE_ID=$(awsq servicediscovery list-namespaces \
  --query "Namespaces[?Name=='${PREFIX}.internal'].Id | [0]" --output text 2>/dev/null)
if [[ -z "$NAMESPACE_ID" || "$NAMESPACE_ID" == "None" ]]; then
  bad "Cloud Map namespace ${PREFIX}.internal is missing"
else
  ok "Cloud Map namespace ${PREFIX}.internal exists"
  DISCOVERED=$(awsq servicediscovery list-services \
    --filters "Name=NAMESPACE_ID,Values=$NAMESPACE_ID,Condition=EQ" \
    --query 'Services[].Name' --output text 2>/dev/null)
  for service in content-api admin-api user-api document-api; do
    if grep -qw -- "$service" <<<"$DISCOVERED"; then
      ok "service discovery record $service.${PREFIX}.internal exists"
    else
      bad "service discovery record $service is missing"
    fi
  done
fi

# ---------------------------------------------------------------------------
printf '\nSummary: %d passed, %d failed, %d warnings\n' "$PASS" "$FAIL" "$WARN"
if (( FAIL > 0 )); then
  echo "Fix the FAIL lines above. WARN lines are expected before the first image deploy."
  exit 1
fi
echo "All required checks passed."
