# syntax=docker/dockerfile:1.7

# Provisioning has to be inside the image: Fargate tasks have no bind mounts.
# Everything here is declarative, so a redeploy restores the datasource,
# dashboard and alert rules exactly as they are in git.
FROM grafana/grafana:11.3.0

COPY provisioning /etc/grafana/provisioning
COPY dashboards /etc/grafana/dashboards

EXPOSE 3000
