# Requirements

## App Scope

Build a functional connector-only backend app in `C:\Users\258746\Desktop\mono_table_app` using Node.js, TypeScript, Express.js, PostgreSQL, raw SQL migrations, `pg`, AJV, `js-yaml`, and `dotenv`.

The app keeps the mono-table model. Connectors are stored in the versioned `items` table with `type = 'connector'`; the public item API surface is `/api/connectors`.

## Business Requirement Summary

The system stores connector versions in one versioned `items` table. Registries remain a UI grouping surface. Connector subtype definitions are static YAML files loaded at server startup and used for config validation.

The namespace field remains removed from the database schema, API contract, tests, Swagger UI, and documentation.

## Exact Table Requirements

Required PostgreSQL tables:

- `registries`
- `items`
- `item_events`

Required constraints:

- `registries.id` primary key
- `items` composite primary key `(id, version)`
- `item_events(item_id, item_version)` foreign key to `items(id, version)` with `ON DELETE CASCADE`
- documented `CHECK` constraints for registry, item, and event statuses

Required indexes:

- `idx_items_id`
- `idx_items_type`
- `idx_items_sub_type`
- `idx_items_registry_id`
- `idx_items_dependencies`
- `idx_item_events_user_unread`
- `idx_item_events_item`

Forbidden tables:

- `connectors`
- `registry_items`
- `workflow_definitions`
- `agent_catalog`
- `catalog_items`

## Exact YAML File Requirements

Default catalog file:

- `config/connector.yml`

Active public catalog:

- the configured connector catalog path, defaulting to `config/connector.yml`

Forbidden file names:

- `config/connector.yaml`

## Functional Requirements

- Health endpoint returns `{ "status": "ok" }`.
- Registry APIs create, list, get, and soft delete registries.
- Connector APIs create, list, get, update, soft delete, create from version, and publish connectors.
- Connector records persist in `items` with `type = 'connector'`.
- There must be no `connectors` table.
- Connector IDs are generated server-side from `sub_type + "_" + random suffix` when no ID is supplied.
- New connectors always start at `version = 1` and `status = DRAFT`.
- Creating with an existing connector ID updates latest `DRAFT` or `ERROR`, creates a new draft from latest `PUBLISHED`, and rejects latest `PUBLISHING` or `DELETED`.
- Create-from-version only works from `PUBLISHED` source connectors.
- Publish sets `PUBLISHING`, returns `202`, then asynchronously simulates publish success or failure.
- Publish success/failure writes `item_events`.
- Publish success leaves connector `runtime_ref` as `NULL`.
- Connector catalog API returns parsed connector YAML.
- Swagger UI exposes only the active public API routes.
- OpenAPI JSON is available for tooling.

## Connector API Requirements

All connector APIs require `registry_id` in the query string or request body, depending on the route.

Required routes:

- `POST /api/connectors`
- `GET /api/connectors`
- `GET /api/connectors/:id/:version`
- `GET /api/connectors/:id/versions`
- `PATCH /api/connectors/:id/:version`
- `DELETE /api/connectors/:id/:version`
- `POST /api/connectors/delete`
- `POST /api/connectors/:id/:version`
- `POST /api/connectors/:id/:version/publish`

Removed public routes:

- `GET /`
- `GET /api/catalog/agents`
- `GET /api/catalog/provider-models`
- all generic `/api/items` routes

## Non-Functional Requirements

- Use PostgreSQL, not SQLite.
- Use raw SQL migrations, not an ORM.
- Keep table names, column names, data types, constraints, and index names exact.
- Keep layers clean: routes, controllers, services, repositories, middleware, and types.
- Do not put real secrets in source files.
- Database, SSL, catalog, docs, provider, and default actor values must be configurable without source changes.
- The app must support Azure PostgreSQL or another external PostgreSQL database through `DATABASE_URL` and SSL settings.
- New environments must create missing database tables automatically when `AUTO_MIGRATE=true`; existing tables must be skipped.
- Keep Swagger connector-only.
- Keep documentation connector-only.

## Validation Requirements

- Registry creation requires `id` and `name`.
- All connector create/update/publish operations require an `ACTIVE` registry.
- Connector subtypes must exist in the configured connector catalog.
- Connector config must validate against the correct connector schema.
- Export `validate_schema(config, schema)` from the validation service.
- Connector dependencies must always be `[]`.
- Caller-provided `sub_type_version` is rejected for connector APIs.

## Kept API Requirements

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

## Out Of Scope Items

- real cloud deployment calls
- real connector calls
- real secret store integration
- frontend workflow builder
- authentication/authorization beyond simple `user_id`
- dynamic connector YAML uploads
- production-grade queue infrastructure
- SSE stream endpoint
- public workflow APIs
- public agent APIs
- public provider-model APIs
- generic public item APIs

## Acceptance Criteria

- Project exists under `C:\Users\258746\Desktop\mono_table_app`.
- Raw migration creates exactly the three documented tables.
- Seed data is connector-only.
- YAML files exist with `.yml` names.
- Connector YAML loads at startup.
- Public APIs are implemented under the requested connector paths.
- Generic `/api/items` routes are not mounted.
- Agent and provider-model catalog routes are not mounted.
- Connector config validation uses YAML schemas.
- Connector dependencies always resolve to `[]`.
- Publish simulation creates success/failure events.
- Documentation files exist with setup, runbook, diagrams, and traceability.
- Swagger UI is available at `/api-docs` and documents the connector-only API.
- `.env.example` documents prerequisites and all required runtime configuration.
- Startup schema creation is idempotent and can run against local or managed PostgreSQL.
