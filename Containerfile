FROM docker.io/library/node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json tsconfig.json ./
RUN npm config set strict-ssl false
RUN npm ci --no-audit --no-fund

COPY src ./src
COPY scripts ./scripts
COPY config ./config
COPY migrations ./migrations
COPY seeds ./seeds
RUN node node_modules/typescript/bin/tsc -p tsconfig.json

FROM docker.io/library/node:22-alpine AS runtime

ARG APP_PORT=3000
ENV NODE_ENV=production \
    APP_NAME=mono_table_app \
    PORT=${APP_PORT} \
    ACTIVE_PROVIDER=aws_bedrock \
    DEFAULT_ACTOR=beta_user \
    AUTO_MIGRATE=true \
    CONFIG_DIR=config \
    CONNECTOR_CATALOG_FILE=connector.yml \
    DB_MIGRATION_FILE=migrations/001_init.sql \
    OPENAPI_JSON_PATH=/openapi.json \
    API_DOCS_PATH=/api-docs

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm config set strict-ssl false \
  && npm ci --omit=dev --no-audit --no-fund \
  && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY config ./config
COPY migrations ./migrations
COPY seeds ./seeds

EXPOSE ${APP_PORT}

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "const port = process.env.PORT; if (!port) process.exit(1); fetch('http://127.0.0.1:' + port + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/src/server.js"]
