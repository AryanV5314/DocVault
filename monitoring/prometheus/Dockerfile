# syntax=docker/dockerfile:1.7

# Config is baked into the image because Fargate tasks cannot mount files from
# the repository. ci-monitoring.yml builds and pushes this image; Terraform's
# monitoring module runs it next to Grafana in one task.
FROM prom/prometheus:v2.55.1

COPY prometheus.yml /etc/prometheus/prometheus.yml
COPY rules /etc/prometheus/rules

EXPOSE 9090
