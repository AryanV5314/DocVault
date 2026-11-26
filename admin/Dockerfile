# syntax=docker/dockerfile:1.7

# ---------------------------------------------------------------------------
# Build stage: the admin console is an independent Vite app, not part of the
# public user frontend.
# ---------------------------------------------------------------------------
FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
ARG VITE_PUBLIC_APP_URL="http://localhost:8080"
ENV VITE_PUBLIC_APP_URL=$VITE_PUBLIC_APP_URL
RUN npm run build

# ---------------------------------------------------------------------------
# Runtime stage: static admin files served by its own nginx container.
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10 AS runtime

# Apply Alpine OS security patches so base-image CVEs are remediated
RUN apk update && apk upgrade

RUN rm -f /etc/nginx/conf.d/default.conf

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
    CMD wget -qO- http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
