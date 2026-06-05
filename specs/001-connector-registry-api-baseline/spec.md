# Feature Specification: Connector Registry API Baseline

## Status

Baseline specification for the FastAPI connector-only backend.

## Goal

Preserve the existing connector-only API behavior in Python/FastAPI while keeping the mono-table PostgreSQL model and Spec Kit governance.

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
- FR-028: Podman workflow SHALL run API plus PostgreSQL when no external database is provided.
- FR-029: Runtime database, SSL, catalog, docs, provider, and default actor settings SHALL be configurable by environment variables.
- FR-030: Startup schema setup SHALL create missing app tables automatically when enabled and skip tables that already exist.

## Acceptance Criteria

- FastAPI starts successfully.
- `/health` returns `{ "status": "ok" }`.
- `/api-docs` loads Swagger UI.
- `/openapi.json` contains connector endpoints and omits removed endpoints.
- `/api/catalog/connectors` returns parsed connector YAML.
- Raw migration creates exactly `registries`, `items`, and `item_events`.
- No `connectors` table exists.
- Connector create validates YAML schema.
- Connector dependencies always resolve to `[]`.
- Connector publish returns 202 and writes item events.
- Publish success leaves `runtime_ref` null.
- Tests pass.
