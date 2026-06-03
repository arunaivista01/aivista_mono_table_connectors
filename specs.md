# Specs

This backend implements the new mono-table item model with PostgreSQL, Express, TypeScript, raw SQL migrations, YAML-backed catalog definitions, and AJV validation. It intentionally ignores the legacy table design.

## Selected Stack And Why

- Node.js and TypeScript: practical backend stack with clear typing for service and repository contracts.
- Express.js: simple REST API routing and middleware.
- PostgreSQL: required database, with JSONB support for `config` and `dependencies`.
- `pg`: direct PostgreSQL access without ORM-generated schema drift.
- Raw SQL migrations: preserve exact documented table names, columns, data types, constraints, and indexes.
- `js-yaml`: load static YAML catalog files at startup.
- AJV: validate item config against JSON Schema from YAML plus the in-code workflow schema.
- Vitest and Supertest: endpoint and service tests without requiring a live database for most checks.
- OpenAPI + Swagger UI: in-app API browser at `/api-docs`, backed by `/openapi.json`.

## PostgreSQL Schema Approach

The schema uses only the documented tables:

- `registries`
- `items`
- `item_events`

No legacy tables are created. `items.registry_id` is a soft reference. The only database foreign key is `item_events(item_id, item_version)` to `items(id, version)`.

The current schema intentionally omits the previous namespace field from both registry and item records.

## Raw SQL Migration Approach

`migrations/001_init.sql` is a single raw SQL migration that creates:

- `pgcrypto`
- `registries`
- `items`
- `item_events`
- exact documented indexes

There is no migration ledger table. The `db:migrate` script applies only `migrations/001_init.sql`.

## YAML Catalog Approach

The app loads these static files at startup:

- `config/catalog.yml`
- `config/connector.yml`
- `config/provider_model_mappings.yml`

The database does not manage catalog entries, and the YAML files are not modified at runtime.

## Validation Approach

`src/services/validation.service.ts` validates:

- registry create input
- active registry resolution
- item type and subtype
- YAML-backed agent/tool config
- YAML-backed connector config
- in-code workflow config schema
- dependency JSON shape
- publish-time dependency existence and status

## API Design

The API uses consistent JSON responses:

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

## Publish Simulation Approach

`POST /api/items/:id/:version/publish` sets the item to `PUBLISHING`, returns `202 Accepted`, and runs a local `setImmediate` simulation. The background task validates config and dependencies, then marks the item `PUBLISHED` or `ERROR` and writes an `item_events` row.

## Test Approach

Tests cover:

- health endpoint
- catalog endpoint loading
- YAML entry presence
- provider mappings
- AJV validation behavior
- item create/update/delete service behavior
- create-from-version service behavior
- publish success/failure service behavior
- item event read update service behavior

Full PostgreSQL integration validation is documented in `runbook.md` because this environment does not expose a ready local PostgreSQL server by default.

## Assumptions

- `beta_user` is the application-layer default author and user during beta.
- The solution intentionally has no registry or item namespace field.
- `workflow` has fixed `sub_type = workflow` and `sub_type_version = 1`.
- Publish is simulated only and performs no cloud calls.

## Out Of Scope

- real AWS AgentCore deployment
- real Azure Durable Functions deployment
- real GCP Cloud Workflows deployment
- real connector network calls
- real secret store integration
- frontend workflow builder
- authentication and authorization beyond simple `user_id`
- dynamic user-uploaded connector YAML
- old data model tables
- production queue infrastructure
- SSE event stream endpoint

## Feature Spec Table

| Feature | Tool/Tech | Files | Notes |
|---|---|---|---|
| PostgreSQL schema | Raw SQL | migrations/001_init.sql | Exact documented tables |
| Seed data | Raw SQL | seeds/seed.sql | Dummy demo rows |
| YAML catalog | js-yaml | config/catalog.yml | Agent/tool entries |
| Connector YAML | js-yaml | config/connector.yml | Connector schemas |
| Provider mappings | js-yaml | config/provider_model_mappings.yml | Model ID mappings |
| Validation | AJV | src/services/validation.service.ts | JSON Schema validation |
| Registry APIs | Express | src/routes/registries.routes.ts | Registry CRUD |
| Item APIs | Express | src/routes/items.routes.ts | Versioned item APIs |
| Publish simulation | Service layer | src/services/publish.service.ts | No cloud calls |
| Item events | PostgreSQL + Express | src/routes/itemEvents.routes.ts | Publish notifications |
| Swagger UI | OpenAPI + Swagger UI CDN | src/routes/docs.routes.ts | API browser and try-it console |
