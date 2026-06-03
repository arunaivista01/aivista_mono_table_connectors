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

ENV NODE_ENV=production \
    PORT=3000 \
    ACTIVE_PROVIDER=aws_bedrock

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm config set strict-ssl false \
  && npm ci --omit=dev --no-audit --no-fund \
  && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY config ./config
COPY migrations ./migrations
COPY seeds ./seeds

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/src/server.js"]
