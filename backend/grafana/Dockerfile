# Grafana for the private admin tier, pushed to ECR as docvault/grafana:<git sha>.
# ECS tasks have no internet access, so dashboards and the data source are baked in
# (provisioned from files) and nothing is downloaded at runtime.
FROM grafana/grafana-oss:11.3.0
COPY provisioning /etc/grafana/provisioning
COPY dashboards /var/lib/grafana/dashboards
# Runs as the image's default non-root user (uid 472).
