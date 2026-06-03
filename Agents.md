# Agents

## App Objective

Build a PostgreSQL-backed mono-table item registry backend for workflows, agents, and connectors using a single versioned `items` table plus `registries` and `item_events`.

## Current Build Status

Implementation is complete and the app is running on port 3000. Static verification of required files and migration names passed. Dependencies are installed, `npm run build` passes, and `npm test` passes with 23 tests.

## Steps Completed

- Batch 0: inspected requirement and created project folder
- Batch 1: created app skeleton and environment config
- Batch 2: added exact PostgreSQL migration
- Batch 3: added documented seed data
- Batch 4: added exact YAML config files
- Batch 5: added YAML loader and validation service
- Batch 6: implemented registry APIs
- Batch 7: implemented item APIs
- Batch 8: implemented create-from-version API
- Batch 9: implemented publish simulation API
- Batch 10: implemented item events APIs
- Batch 11: implemented catalog APIs
- Batch 12: added tests
- Batch 13: added documentation, diagrams, runbook, traceability, and Swagger UI

## Next Steps

- Start PostgreSQL and run `npm run db:reset`.
- Exercise the sample curl workflow in `runbook.md`.
- Open Swagger UI at `http://localhost:3000/api-docs`.

## Important Commands

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run db:reset
npm run dev
npm test
```

Swagger UI:

```powershell
Start-Process http://localhost:3000/api-docs
```

## Handoff Notes

- `Readme.md` is intentionally named with only the first letter capitalized.
- `config/*.yml` files are static and loaded at startup.
- Publish is simulated only and does not call AWS, Azure, or GCP.
- SSE stream endpoint is documented as out of scope.
- Swagger UI is served at `/api-docs`; OpenAPI JSON is served at `/openapi.json`.
- The namespace field was removed from schema, API requests, Swagger, tests, and docs. Keep it out of future changes unless explicitly reintroduced.

## Token-Exhaustion Continuation Guide

If continuing in a new agent session:

1. Read `KT/Handoff.md`.
2. Check `git status` or file tree before editing.
3. Preserve exact SQL schema names and YAML filenames.
4. Run install/build/test if npm is available.
5. Do not introduce ORM migrations or legacy tables.

## Schema Warnings

- Use `registries`, `items`, and `item_events` only.
- Do not create `registry_items`, `workflow_definitions`, `agent_catalog`, or `catalog_items`.
- Do not add `idx_items_status`.
- Do not add a foreign key from `items.registry_id`.
- Do not rename `item_events.read`.
- Do not rename `idx_item_events_item`.
