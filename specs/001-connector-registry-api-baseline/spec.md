# Feature Specification: Connector Registry API Baseline

## Status

Baseline specification for the existing completed connector-only backend.

This is not a greenfield feature.

## Goal

Capture the current connector-only API behavior as the regression contract for future Spec-Driven Development.

## User Stories

### Story 1 - Manage registries

As an API consumer, I can create, list, get, and soft-delete registries so connectors can be grouped under a registry.

### Story 2 - Manage connector versions

As an API consumer, I can create, list, get, update, delete, and version connectors through `/api/connectors`.

### Story 3 - Validate connector configuration

As an API consumer, invalid connector config is rejected using the configured connector catalog, which defaults to `config/connector.yml`.

### Story 4 - Publish connector

As an API consumer, I can publish a connector, receive immediate `PUBLISHING`, and later observe `PUBLISHED` or `ERROR`.

### Story 5 - Read publish events

As an API consumer, I can read and mark connector publish outcome events as read.

### Story 6 - Run locally and in Podman

As a developer, I can run the API manually or through Podman with PostgreSQL.

### Story 7 - Configure new environments

As an operator, I can point the app at local, Azure, or other external PostgreSQL databases and update catalog/docs/provider/default actor settings without changing source code.

## Functional Requirements

- FR-001: The app SHALL expose `/api/connectors` as the public connector API.
- FR-002: The app SHALL store connectors in `items` where `type = 'connector'`.
- FR-003: The app SHALL NOT create or use a `connectors` table.
- FR-004: The app SHALL require `registry_id` for all connector APIs.
- FR-005: The app SHALL validate connector `sub_type` against the configured connector catalog.
- FR-006: The app SHALL reject caller-provided `sub_type_version`.
- FR-007: The app SHALL resolve `sub_type_version` from the configured connector catalog.
- FR-008: The app SHALL validate connector config using `validate_schema(config, schema)`.
- FR-009: The app SHALL enforce connector dependencies as `[]`.
- FR-010: The app SHALL create new connectors as version `1` with status `DRAFT`.
- FR-011: The app SHALL update latest `DRAFT` or `ERROR` in place when POSTing with an existing connector id.
- FR-012: The app SHALL create a new draft version when POSTing with an existing connector id whose latest version is `PUBLISHED`.
- FR-013: The app SHALL reject POST with existing id when latest version is `PUBLISHING` or `DELETED`.
- FR-014: The app SHALL allow explicit create-from-version through `POST /api/connectors/{id}/{version}` only from `PUBLISHED`.
- FR-015: The app SHALL publish connectors through `POST /api/connectors/{id}/{version}/publish`.
- FR-016: Publish SHALL immediately set status to `PUBLISHING` and return `202`.
- FR-017: Publish SHALL simulate validation asynchronously.
- FR-018: Publish success SHALL set `PUBLISHED`.
- FR-019: Publish failure SHALL set `ERROR` and `status_detail`.
- FR-020: Connector publish SHALL leave `runtime_ref = NULL`.
- FR-021: Publish success/failure SHALL insert an `item_events` row.
- FR-022: The app SHALL expose `GET /api/catalog/connectors`.
- FR-023: The app SHALL NOT expose `GET /api/catalog/agents`.
- FR-024: The app SHALL NOT expose `GET /api/catalog/provider-models`.
- FR-025: The app SHALL NOT expose `GET /`.
- FR-026: The app SHALL NOT expose generic public `/api/items` routes.
- FR-027: Swagger SHALL document only active public APIs.
- FR-028: Podman workflow SHALL run API plus PostgreSQL.
- FR-029: Runtime database, SSL, catalog, docs, provider, and default actor settings SHALL be configurable by environment variables.
- FR-030: The app SHALL support `DATABASE_URL` for Azure PostgreSQL and other external PostgreSQL services.
- FR-031: The app SHALL support discrete `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` settings for local/test databases.
- FR-032: Startup schema setup SHALL create missing app tables automatically when enabled and skip tables that already exist.

## API Contract Summary

List all active endpoints:

- GET /health
- GET /api-docs
- GET /openapi.json
- GET /api/catalog/connectors
- POST /api/registries
- GET /api/registries
- GET /api/registries/:id
- DELETE /api/registries/:id
- POST /api/connectors
- GET /api/connectors
- GET /api/connectors/:id/:version
- GET /api/connectors/:id/versions
- PATCH /api/connectors/:id/:version
- DELETE /api/connectors/:id/:version
- POST /api/connectors/delete
- POST /api/connectors/:id/:version
- POST /api/connectors/:id/:version/publish
- GET /api/item-events
- PATCH /api/item-events/:id

Removed endpoints:

- GET /
- GET /api/catalog/agents
- GET /api/catalog/provider-models
- generic public /api/items routes

## Validation Rules

- `registry_id` is required for connector APIs.
- Connector `type` may be omitted or must be `connector`.
- `sub_type` must be one of the keys in the configured connector catalog.
- `sub_type_version` must not be accepted from callers.
- Connector config must pass `validate_schema`.
- Connector dependencies must be omitted or `[]`.
- Connector publish must verify dependencies are `[]`.

## Data Model Rules

- Use PostgreSQL.
- Use raw SQL migrations.
- Use idempotent table/index creation for startup schema setup.
- Required tables:
  - `registries`
  - `items`
  - `item_events`
- Connectors are rows in `items`, not a separate table.
- `items` uses composite key `(id, version)`.
- `item_events` references `(item_id, item_version)`.

## Out of Scope

- public agent APIs
- public workflow APIs
- public provider-model APIs
- public generic item APIs
- real connector network calls
- real cloud deployment
- real secret store integration
- dynamic connector YAML upload
- production queue infrastructure
- SSE stream endpoint

## Acceptance Criteria

- AC-001: `npm run build` passes.
- AC-002: `npm test` passes.
- AC-003: Podman workflow starts API and PostgreSQL.
- AC-004: `/health` returns ok.
- AC-005: `/api-docs` loads Swagger.
- AC-006: `/openapi.json` contains connector endpoints.
- AC-007: `/openapi.json` does not contain removed endpoints.
- AC-008: `/api/catalog/connectors` returns connector YAML content.
- AC-009: Connector create validates YAML schema.
- AC-010: Connector publish creates item events.
- AC-011: Connector publish leaves runtime_ref null.
- AC-012: Docs remain connector-only.
- AC-013: A new database environment can be initialized without manual table creation when `AUTO_MIGRATE=true`.
- AC-014: Azure PostgreSQL or another external PostgreSQL service can be selected through environment variables without code changes.
