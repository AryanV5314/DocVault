#!/usr/bin/env bash
# Roll one ECS service to an image tag, verify, and record last-known-good tags.
# Usage: scripts/deploy-service.sh <service> <tag> [--rollback] [--detach]
# A failing rollout is reverted by the ECS circuit breaker; this script then exits non-zero.
# --detach hands the rollout to ECS and returns at once instead of waiting for it.
source "$(dirname "$0")/_common.sh"
SVC="${1:?service}"; TAG="${2:?tag}"; shift 2
MODE=""; DETACH=0
for arg in "$@"; do
  case "$arg" in
    --rollback) MODE="--rollback" ;;
    --detach)   DETACH=1 ;;
    *)          die "unknown option: $arg" ;;
  esac
done
FAMILY="${PREFIX}-${SVC}"
LAST="/${PROJECT}/${ENVIRONMENT}/last-good/${SVC}"
PREV="/${PROJECT}/${ENVIRONMENT}/previous-good/${SVC}"

CUR_TD=$(aws ecs describe-services --cluster "$CLUSTER" --services "$SVC" --query 'services[0].taskDefinition' --output text | tr -d '\r')
[ "$CUR_TD" != "None" ] || die "service $SVC not found"
# Windows AWS CLI emits CRLF even for --output text; a trailing \r makes every comparison
# (and the tag written to SSM for rollback) wrong.
CUR_TAG=$(aws ecs describe-task-definition --task-definition "$CUR_TD" \
  --query "taskDefinition.containerDefinitions[?name=='app'].image|[0]" --output text | tr -d '\r' | awk -F: '{print $NF}')
# Newest revision of the family, which is the one carrying the current Terraform-managed
# env/secrets. Skipping is only safe when the service already runs that exact revision.
LATEST_TD=$(aws ecs describe-task-definition --task-definition "$FAMILY" \
  --query taskDefinition.taskDefinitionArn --output text | tr -d '\r')
if [ "$CUR_TAG" = "$TAG" ] && [ "$CUR_TD" = "$LATEST_TD" ]; then
  ssm_put "$LAST" "$TAG"
  log "$SVC already runs $TAG on the newest task definition; nothing to deploy"
  exit 0
fi

# Start from the newest revision so Terraform-managed env/secret changes are kept.
BASE=$(aws ecs describe-task-definition --task-definition "$FAMILY" --query taskDefinition --output json)
NEW=$(jq --arg app "$ECR_REGISTRY/$PROJECT/$SVC:$TAG" --arg prom "$ECR_REGISTRY/$PROJECT/prometheus:$TAG" '
  .containerDefinitions |= map(if .name=="app" then .image=$app elif .name=="prometheus" then .image=$prom else . end)
  | del(.taskDefinitionArn,.revision,.status,.requiresAttributes,.compatibilities,.registeredAt,.registeredBy)' <<<"$BASE")
NEW_TD=$(aws ecs register-task-definition --cli-input-json "$NEW" --query taskDefinition.taskDefinitionArn --output text | tr -d '\r')
log "$SVC: $CUR_TAG -> $TAG ($NEW_TD)"

aws ecs update-service --cluster "$CLUSTER" --service "$SVC" --task-definition "$NEW_TD" --force-new-deployment >/dev/null
# Only services that really moved are listed here, so the workflow's rollback step
# never reverts a service this run decided to leave alone.
[ -n "${DEPLOY_LOG:-}" ] && printf '%s\n' "$SVC" >> "$DEPLOY_LOG"
# Detach: ECS keeps draining and replacing tasks on its own, and the circuit breaker
# still reverts a rollout whose tasks never become healthy. Nothing here can report
# that outcome, which is why it is opt-in and skips the smoke test.
if [ "$DETACH" = 1 ]; then
  ssm_put "$PREV" "$CUR_TAG"; ssm_put "$LAST" "$TAG"
  log "$SVC: rollout of $TAG started (detached, not waiting)"
  exit 0
fi
if ! timeout 1200 aws ecs wait services-stable --cluster "$CLUSTER" --services "$SVC"; then
  die "$SVC did not stabilise in time; ECS will roll back (circuit breaker). Current tag recorded: $CUR_TAG"
fi
STATE=$(aws ecs describe-services --cluster "$CLUSTER" --services "$SVC" \
  --query "services[0].deployments[?status=='PRIMARY']|[0].[rolloutState,taskDefinition]" --output text | tr -d '\r')
ROLL=$(awk '{print $1}' <<<"$STATE"); RUNNING_TD=$(awk '{print $2}' <<<"$STATE")
if [ "$ROLL" != "COMPLETED" ] || [ "$RUNNING_TD" != "$NEW_TD" ]; then
  die "$SVC deployment of $TAG was rolled back by ECS (rolloutState=$ROLL). Still serving $CUR_TAG."
fi

if [ "$MODE" = "--rollback" ]; then ssm_put "$PREV" "$CUR_TAG"; ssm_put "$LAST" "$TAG"
elif [ "$CUR_TAG" != "$TAG" ]; then ssm_put "$PREV" "$CUR_TAG"; ssm_put "$LAST" "$TAG"
else ssm_put "$LAST" "$TAG"; fi
log "$SVC is healthy on $TAG"
