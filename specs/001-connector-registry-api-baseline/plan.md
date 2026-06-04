# Implementation Plan: Connector Registry API Baseline

## Purpose

Document the current implementation architecture and quality gates so future features can be planned consistently.

## Current Stack

- Node.js
- TypeScript
- Express.js
- PostgreSQL
- Raw SQL migrations
- pg
- AJV
- js-yaml
- Vitest
- Supertest
- OpenAPI/Swagger UI
- Podman
- dotenv-backed runtime configuration

## Architecture

- Routes handle HTTP paths.
- Controllers handle request/response.
- Services enforce connector business rules.
- Repositories execute raw SQL.
- Validation service loads connector schema and validates config.
- PostgreSQL persists registries, items, and item_events.
- Startup can apply the idempotent raw SQL migration before listening.
- Podman runs API with local PostgreSQL or an externally supplied PostgreSQL URL.

## Source Files

List expected key files:

- src/app.ts
- src/server.ts
- src/config/env.ts
- src/config/openapi.ts
- src/db/schema.ts
- src/routes/connectors.routes.ts
- src/controllers/connectors.controller.ts
- src/services/connectors.service.ts
- src/services/validation.service.ts
- src/repositories/items.repository.ts
- src/routes/registries.routes.ts
- src/routes/catalog.routes.ts
- src/routes/itemEvents.routes.ts
- config/connector.yml
- migrations/001_init.sql
- seeds/seed.sql
- Containerfile
- scripts/podman-up.ps1
- scripts/podman-down.ps1

## Technical Decisions

- Connector-specific APIs are public.
- Mono-table `items` remains the persistence model.
- No `connectors` table.
- No public `/api/items`.
- No agent/workflow/provider-model public routes.
- Connector publish is simulated.
- `item_events` logs publish outcomes.
- Database, SSL, catalog, docs, provider, and default actor settings are environment-backed.
- New environments rely on `AUTO_MIGRATE=true` and idempotent table/index creation.

## Quality Gates

- npm run build
- npm test
- Podman build/start for container changes
- /health smoke test
- /api-docs smoke test
- /openapi.json contract inspection
- schema startup check against PostgreSQL when database setup changes

## Risk Areas

- Accidentally reintroducing generic item routes.
- Accidentally adding a connectors table.
- Stale Swagger entries.
- Stale docs referring to agents/workflows as active scope.
- Database reset required after schema changes.
- Podman scripts must remain Windows/PowerShell friendly.
- Environment defaults must remain overridable for Azure PostgreSQL and other managed database deployments.

## No Code Changes Required

This baseline plan should not require application code changes unless inconsistencies are discovered.
