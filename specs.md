# Specs

This backend is now a connector-only API app built on the existing mono-table model. The public API surface is centered on `/api/connectors`, while persistence continues to use PostgreSQL raw SQL tables `registries`, `items`, and `item_events`.

## Spec Kit Governance

The Spec Kit baseline for this completed app lives at `specs/001-connector-registry-api-baseline/`.

Governance files:

- `.specify/memory/constitution.md`
- `specs/001-connector-registry-api-baseline/spec.md`
- `specs/001-connector-registry-api-baseline/plan.md`
- `specs/001-connector-registry-api-baseline/tasks.md`
- `specs/001-connector-registry-api-baseline/quickstart.md`
- `specs/001-connector-registry-api-baseline/contracts/api-contract.md`
- `specs/001-connector-registry-api-baseline/data-model.md`
- `specs/001-connector-registry-api-baseline/research.md`

Future work must use the constitution and baseline spec as the regression contract before implementation.

## Selected Stack And Why

- Node.js and TypeScript: practical backend stack with clear service and repository contracts.
- Express.js: simple REST API routing and middleware.
- PostgreSQL: required database, with JSONB support for connector `config` and `dependencies`.
- `pg`: direct PostgreSQL access without ORM-generated schema drift.
- Raw SQL migrations: preserve exact documented table names, columns, data types, constraints, and indexes.
- `js-yaml`: load static YAML connector definitions at startup.
- AJV: validate connector config against JSON Schema from YAML.
- Vitest and Supertest: endpoint and service tests without requiring a live database for most checks.
- OpenAPI + Swagger UI: in-app API browser at `/api-docs`, backed by `/openapi.json`.
- Podman: local container workflow for the API plus PostgreSQL.
- dotenv-backed environment configuration: database, SSL, catalog, docs, provider, and default actor settings are configurable without source changes.

## PostgreSQL Schema Approach

The schema uses only these tables:

- `registries`
- `items`
- `item_events`

Connector records are stored in `items` with `type = 'connector'`. There is no `connectors` table and no legacy table design. `items.registry_id` is a soft reference. The only database foreign key is `item_events(item_id, item_version)` to `items(id, version)`.

The current schema intentionally has no namespace field on registries, items, APIs, tests, or documentation. Service Bus connector config may still contain a provider-specific `namespace` property; that is connector configuration, not the removed application field.

## Raw SQL Migration Approach

`migrations/001_init.sql` is a single raw SQL migration that creates:

- `pgcrypto`
- `registries`
- `items`
- `item_events`
- documented indexes

There is no migration ledger table. The `db:migrate` script applies the configured `DB_MIGRATION_FILE`, which defaults to `migrations/001_init.sql`. The migration is idempotent: table and index creation uses `IF NOT EXISTS`, so new environments create missing tables and existing tables are skipped.

## YAML Catalog Approach

The public catalog endpoint is connector-only:

- `GET /api/catalog/connectors`

The app keeps YAML assets under `config/` for startup validation and future extension, but only connector catalog data is exposed through the public API. The active connector catalog path is configured with `CONNECTOR_CATALOG_PATH` or `CONFIG_DIR` plus `CONNECTOR_CATALOG_FILE`. Removed public catalog routes for agents and provider models return 404.

## Validation Approach

`src/services/validation.service.ts` validates:

- registry create input
- active registry resolution
- connector subtype existence in the configured connector catalog
- connector config with exported `validate_schema(config, schema)`
- connector dependencies, which must always be `[]`

Generic item, workflow, and agent validation paths are inactive because generic `/api/items` and agent/provider catalog endpoints are no longer mounted.

## API Design

Successful responses use:

```json
{
  "data": {}
}
```

Errors use:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human readable message",
    "details": {}
  }
}
```

Swagger UI is served from `GET /api-docs`. The OpenAPI JSON document is served from `GET /openapi.json`.

The docs paths can be changed with `API_DOCS_PATH` and `OPENAPI_JSON_PATH`. The OpenAPI server URL is configured with `PUBLIC_BASE_URL`.

## Public API Surface

Kept endpoints:

- `GET /health`
- `GET /api-docs`
- `GET /openapi.json`
- `GET /api/catalog/connectors`
- `POST /api/registries`
- `GET /api/registries`
- `GET /api/registries/:id`
- `DELETE /api/registries/:id`
- `POST /api/connectors`
- `GET /api/connectors`
- `GET /api/connectors/:id/:version`
- `GET /api/connectors/:id/versions`
- `PATCH /api/connectors/:id/:version`
- `DELETE /api/connectors/:id/:version`
- `POST /api/connectors/delete`
- `POST /api/connectors/:id/:version`
- `POST /api/connectors/:id/:version/publish`
- `GET /api/item-events`
- `PATCH /api/item-events/:id`

Removed public endpoints:

- `GET /`
- `GET /api/catalog/agents`
- `GET /api/catalog/provider-models`
- all generic `/api/items` routes

## Connector Behavior

- Every connector API requires `registry_id`.
- Connector records always persist as `items.type = 'connector'`.
- Client-provided `type` may be omitted or must be `connector`.
- Client-provided `sub_type_version` is rejected; the app resolves it from connector YAML.
- Connector dependencies must be omitted or `[]`.
- Creating without an `id` creates version 1 in `DRAFT`.
- Creating with an existing `id` updates latest `DRAFT` or `ERROR`, creates a new draft from latest `PUBLISHED`, and rejects latest `PUBLISHING` or `DELETED`.
- Publish sets `PUBLISHING`, returns `202 Accepted`, then simulates validation.
- Successful publish sets `PUBLISHED`, leaves `runtime_ref = NULL`, and writes `publish_succeeded`.
- Failed publish sets `ERROR` and writes `publish_failed`.

## Test Approach

Tests cover:

- health endpoint
- Swagger/OpenAPI exposure
- removed route 404 behavior
- connector catalog loading
- AJV connector validation and exported `validate_schema`
- connector create/update/delete/version/publish service behavior
- item event read update service behavior

Full PostgreSQL integration validation is documented in `runbook.md`. It can run against local PostgreSQL, the Podman PostgreSQL container, Azure PostgreSQL, or another external PostgreSQL service by changing environment variables.

## Container Approach

`Containerfile` builds the API with a Node 22 Alpine build stage and runs it with production dependencies only. `scripts/podman-up.ps1` starts PostgreSQL 16 only when no external database URL is supplied, resets/seeds the documented app tables by default, starts the API container, and waits for `/health`. `scripts/podman-down.ps1` stops the configured containers while preserving the PostgreSQL named volume.

## Configuration Contract

Runtime behavior must be controlled with environment variables rather than source edits. Key settings include:

- `DATABASE_URL` or `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD`
- `DB_SSL` and `DB_SSL_REJECT_UNAUTHORIZED` for managed PostgreSQL services
- `AUTO_MIGRATE` and `DB_MIGRATION_FILE` for schema creation
- `CONFIG_DIR`, `CONNECTOR_CATALOG_FILE`, `CONNECTOR_CATALOG_PATH`, and `REQUIRED_CONNECTOR_SUBTYPES`
- `ACTIVE_PROVIDER` and `DEFAULT_ACTOR`
- `PUBLIC_BASE_URL`, `OPENAPI_JSON_PATH`, `API_DOCS_PATH`, and Swagger asset URLs

## Assumptions

- `DEFAULT_ACTOR` supplies the application-layer default author and user during beta; the sample environment sets it to `beta_user`.
- The solution intentionally has no registry or item namespace field.
- The public app is connector-only even though some inactive source files remain for future extension.
- Publish is simulated only and performs no cloud calls.

## Out Of Scope

- real connector network calls
- real secret store integration
- frontend workflow builder
- authentication and authorization beyond simple `user_id`
- dynamic user-uploaded connector YAML
- old data model tables
- production queue infrastructure
- SSE event stream endpoint
- public workflow, agent, provider-model, or generic item APIs

## Feature Spec Table

| Feature | Tool/Tech | Files | Notes |
|---|---|---|---|
| PostgreSQL schema | Raw SQL | `migrations/001_init.sql` | Exact documented tables |
| Seed data | Raw SQL | `seeds/seed.sql` | Connector-only demo rows |
| Connector YAML | js-yaml | `config/connector.yml` by default | Connector subtype schemas |
| Validation | AJV | `src/services/validation.service.ts` | `validate_schema` and connector validation |
| Registry APIs | Express | `src/routes/registries.routes.ts` | Registry CRUD |
| Connector APIs | Express | `src/routes/connectors.routes.ts` | Public item API surface |
| Publish simulation | Service layer | `src/services/connectors.service.ts` | No runtime refs for connectors |
| Item events | PostgreSQL + Express | `src/routes/itemEvents.routes.ts` | Publish notifications |
| Swagger UI | OpenAPI + Swagger UI CDN | `src/routes/docs.routes.ts` | Connector-only API browser |
| Podman stack | Podman + PostgreSQL | `Containerfile`, `scripts/podman-up.ps1` | Containerized local run |
| Runtime config | dotenv | `src/config/env.ts`, `.env.example` | External database and catalog configuration |
| Auto schema setup | Raw SQL + pg | `src/db/schema.ts`, `migrations/001_init.sql` | Startup table creation when enabled |
