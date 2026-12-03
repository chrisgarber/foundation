# syntax=docker/dockerfile:1
FROM rust:1-bookworm AS api-build
WORKDIR /src
COPY api/ .
RUN cargo build --locked --release --all-features

FROM python:3.13-slim-bookworm AS api
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=api-build /src/target/release/foundation-api /usr/local/bin/foundation-api
COPY deploy/canary.py /opt/foundation/canary.py
USER 65532:65532
ENTRYPOINT ["foundation-api"]

FROM node:24-bookworm-slim AS web-build
WORKDIR /src
COPY web/package*.json ./
RUN npm ci
COPY web/ .
RUN --mount=type=secret,id=public_web_env,target=/src/.env.production,required=true npm run build

FROM nginx:stable-alpine AS web
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=web-build /src/dist /usr/share/nginx/html
USER nginx
ENTRYPOINT ["nginx", "-g", "daemon off;"]
