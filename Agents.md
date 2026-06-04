# Agents

## App Objective

Build and maintain a connector-only API app backed by PostgreSQL mono-table persistence. The public item API is `/api/connectors`; connector versions are stored in the existing `items` table with `type = 'connector'`.

## Current Build Status

The connector-only implementation is complete in `C:\Users\258746\Desktop\mono_table_app`. The app keeps raw SQL tables `registries`, `items`, and `item_events`, serves Swagger UI at the configured docs path, and no longer exposes the root landing route, agent catalog route, provider-model catalog route, or generic `/api/items` routes. Runtime database, SSL, catalog, docs, provider, and default actor settings are environment-backed. The TypeScript build passes, Vitest passes with 28 tests, and the Podman stack is available through `scripts/podman-up.ps1`.

## Spec-Driven Development Rules

- Start future behavior changes from `.specify/memory/constitution.md`.
- Use `specs/001-connector-registry-api-baseline/spec.md` as the current regression contract.
- Create or update a spec, plan, tasks, and verification notes before implementation.
- Keep connector-only API scope unless a new approved spec expands it.
- Keep operational values configurable through environment variables; do not hardcode database, catalog, docs, provider, or default actor values in service code.
- Update `Readme.md`, `specs.md`, `runbook.md`, `Agents.md`, and KT docs after functional changes.

## Steps Completed

- Batch 0: inspected requirement and created project folder
- Batch 1: created app skeleton and environment config
- Batch 2: added exact PostgreSQL migration
- Batch 3: added seed data
- Batch 4: added YAML config files
- Batch 5: added YAML loader and validation service
- Batch 6: implemented registry APIs
- Batch 7: implemented original generic item APIs
- Batch 8: implemented original create-from-version API
- Batch 9: implemented original publish simulation API
- Batch 10: implemented item events APIs
- Batch 11: implemented catalog APIs
- Batch 12: added tests
- Batch 13: added documentation, diagrams, runbook, traceability, and Swagger UI
- Change: removed the namespace field from schema, services, Swagger, tests, and docs
- Batch 14: converted the public API surface to connector-only
- Batch 15: refreshed Swagger, seed data, tests, and documentation for connector-only usage
- Batch 18: added Spec Kit constitution, baseline spec, plan, tasks, quickstart, contract, data model, research notes, and documentation pointers

## Public API Rules

- `/api/connectors` is the only public item mutation/read surface.
- Connector APIs always require `registry_id`.
- Connector dependencies must always be `[]`.
- Connector publish is simulated and leaves `runtime_ref` as `NULL`.
- `GET /` intentionally returns 404.
- `/api/catalog/agents`, `/api/catalog/provider-models`, and `/api/items` are intentionally inactive public routes.

## Important Commands

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run dev
npm test
```

Swagger UI:

```powershell
$baseUrl = $env:PUBLIC_BASE_URL
if (-not $baseUrl) { $baseUrl = "http://localhost:3000" }
$docsPath = $env:API_DOCS_PATH
if (-not $docsPath) { $docsPath = "/api-docs" }
Start-Process "$baseUrl$docsPath"
```

## Handoff Notes

- `Readme.md` is intentionally named with only the first letter capitalized.
- `config/connector.yml` is the default public catalog source; `CONNECTOR_CATALOG_PATH` or `CONFIG_DIR` plus `CONNECTOR_CATALOG_FILE` can override it.
- Other YAML assets may remain in the repo for future extension, but they are not public API surfaces.
- Publish is simulated only and does not call AWS, Azure, GCP, or connector providers.
- SSE stream endpoint is out of scope.
- Swagger UI and OpenAPI JSON use `API_DOCS_PATH` and `OPENAPI_JSON_PATH`, defaulting to `/api-docs` and `/openapi.json`.
- New environments should keep `AUTO_MIGRATE=true` so missing tables are created automatically. Existing tables are skipped.
- The namespace field was removed from schema, API requests, Swagger, tests, and docs. Keep it out unless explicitly reintroduced.

## Continuation Guide

If continuing in a new agent session:

1. Read `KT/Handoff.md`.
2. Check the file tree and pending changes before editing.
3. Preserve exact SQL schema names and YAML filenames.
4. Keep the public API connector-only unless the user explicitly expands scope.
5. Run build and tests after changes.
6. Do not introduce ORM migrations, a `connectors` table, or legacy tables.

## Schema Warnings

- Use `registries`, `items`, and `item_events` only.
- Do not create `connectors`, `registry_items`, `workflow_definitions`, `agent_catalog`, or `catalog_items`.
- Do not add `idx_items_status`.
- Do not add a foreign key from `items.registry_id`.
- Do not rename `item_events.read`.
- Do not rename `idx_item_events_item`.
