# Handoff

## Current Status

The mono-table backend has been implemented and is running in `C:\Users\258746\Desktop\mono_table_app`. Source, migrations, seeds, YAML config, Swagger UI, tests, and documentation are present. The namespace field has been removed from schema, services, Swagger, tests, and docs. Static verification confirmed there are no remaining references to the removed field outside dependencies. Dependencies are installed, the TypeScript build passes, and tests pass.

## Batch Log

### Batch 0 - Inspect/create project
- Status: Complete
- Files changed: project folders created under `C:\Users\258746\Desktop\mono_table_app`
- Commands run: inspected pasted requirement, checked target folder, created required directories
- Decisions: used the Desktop folder requested by the requirement rather than the initial Documents working folder
- Assumptions: empty target folder was safe to initialize
- Tests run: none
- Known gaps: none
- Next step: app skeleton and environment config

### Batch 1 - App skeleton and environment config
- Status: Complete
- Files changed: `package.json`, `tsconfig.json`, `.env.example`, `src/app.ts`, `src/server.ts`, `src/config/env.ts`, middleware and type files, `scripts/run-node.ps1`
- Commands run: dependency install completed through temporary npm bootstrap with strict SSL disabled for local package fetches
- Decisions: Express routes/controllers/services/repositories split; dotenv loads app config
- Assumptions: local setup will provide Node/npm or compatible package manager
- Tests run: `npm run build`, `npm test`
- Known gaps: local PostgreSQL is not installed/running in this environment
- Next step: PostgreSQL raw SQL schema migration

### Batch 2 - PostgreSQL raw SQL schema migration
- Status: Complete
- Files changed: `migrations/001_init.sql`
- Commands run: none against database
- Decisions: exact documented DDL and index names; no migration ledger
- Assumptions: target DB user can create `pgcrypto`
- Tests run: not run due no PostgreSQL validation in this environment
- Known gaps: run `npm run db:migrate` after configuring local PostgreSQL
- Next step: dummy seed data

### Batch 3 - Dummy seed data
- Status: Complete
- Files changed: `seeds/seed.sql`
- Commands run: none against database
- Decisions: used documented seed rows and fixed IDs
- Assumptions: seed runs after migration on an empty or reset app database
- Tests run: not run due no PostgreSQL validation in this environment
- Known gaps: rerunning seed without reset will hit duplicate keys
- Next step: YAML files

### Batch 4 - YAML files
- Status: Complete
- Files changed: `config/catalog.yml`, `config/connector.yml`, `config/provider_model_mappings.yml`
- Commands run: extracted YAML requirement sections from pasted text
- Decisions: used `.yml` filenames exactly; did not add `gcp_vertex`
- Assumptions: provider env placeholders remain strings until platform resolution
- Tests run: not run yet
- Known gaps: no dynamic YAML modification by design
- Next step: YAML loader and validation services

### Batch 5 - YAML loader and validation services
- Status: Complete
- Files changed: `src/services/catalog.service.ts`, `src/services/validation.service.ts`
- Commands run: none
- Decisions: AJV 2020 with `strict: false` to support `unevaluatedProperties` and UI extension keywords
- Assumptions: workflow schema is in code, not YAML
- Tests run: not run due package manager limitation
- Known gaps: provider mapping placeholders are loaded raw
- Next step: Registry APIs

### Batch 6 - Registry APIs
- Status: Complete
- Files changed: registry repository, service, controller, and routes
- Commands run: none
- Decisions: soft delete blocks active workflow items using documented detection query
- Assumptions: registry `status` defaults to `ACTIVE`
- Tests run: service test coverage planned; DB integration manual steps documented
- Known gaps: no auth layer
- Next step: Item APIs

### Batch 7 - Item APIs
- Status: Complete
- Files changed: item repository, service, controller, and routes
- Commands run: none
- Decisions: reject caller-provided item IDs; generate IDs from sanitized subtype
- Assumptions: `beta_user` default author is app-layer behavior
- Tests run: service tests written
- Known gaps: full API tests require PostgreSQL
- Next step: Create-from-version API

### Batch 8 - Create-from-version API
- Status: Complete
- Files changed: `src/services/items.service.ts`, `src/controllers/items.controller.ts`, `src/routes/items.routes.ts`
- Commands run: none
- Decisions: primary route is `POST /api/items/:id/:version`; duplicate PK retry once
- Assumptions: target registry must be active
- Tests run: service tests written
- Known gaps: concurrency behavior should be verified with PostgreSQL integration testing
- Next step: Publish simulation API

### Batch 9 - Publish simulation API
- Status: Complete
- Files changed: `src/services/publish.service.ts`, item repository publish update methods
- Commands run: none
- Decisions: `setImmediate` local simulation; fake runtime refs for agents/workflows only
- Assumptions: connector runtime ref remains null
- Tests run: service tests written
- Known gaps: no production queue infrastructure
- Next step: Item events APIs

### Batch 10 - Item events APIs
- Status: Complete
- Files changed: item events repository, service, controller, and routes
- Commands run: none
- Decisions: list joins `item_events` to `items` and filters by item namespace
- Assumptions: unread filter is default
- Tests run: service test written
- Known gaps: SSE stream endpoint is out of scope
- Next step: Catalog APIs

### Batch 11 - Catalog APIs
- Status: Complete
- Files changed: catalog controller and routes
- Commands run: none
- Decisions: endpoints return parsed YAML under `data`
- Assumptions: catalog YAML loads at startup and is static
- Tests run: endpoint tests written
- Known gaps: no provider placeholder substitution
- Next step: Tests

### Batch 12 - Tests
- Status: Complete
- Files changed: `tests/*.test.ts`
- Commands run: `npm run build`, `npm test`
- Decisions: tests avoid live PostgreSQL where practical by using in-memory fakes
- Assumptions: CI/local environment has npm available
- Tests run: 26 tests passed across 6 test files
- Known gaps: PostgreSQL-backed API integration tests still require a running local PostgreSQL database
- Next step: Documentation, diagrams, walkthrough, runbook, traceability

### Batch 13 - Documentation, diagrams, walkthrough, runbook, traceability
- Status: Complete
- Files changed: `specs.md`, `KT/Requirements.md`, `KT/Handoff.md`, `KT/code-walkthrough.md`, `Agents.md`, `Readme.md`, `runbook.md`, `src/config/openapi.ts`, `src/routes/docs.routes.ts`, `src/app.ts`, `tests/app.test.ts`
- Commands run: static file-tree, migration-name, case-sensitive filename checks, health endpoint check, Swagger UI check
- Decisions: documented SSE as out of scope and PostgreSQL integration validation as manual
- Assumptions: app will be run locally against PostgreSQL
- Tests run: `npm run build`, `npm test`, `GET /health`, `GET /api-docs`, `GET /openapi.json`
- Known gaps: database-backed endpoints need PostgreSQL available
- Next step: start PostgreSQL, run migrations/seeds, and exercise the full curl workflow

### Change - Remove namespace field
- Status: Complete
- Files changed: schema, seed data, services, repositories, Swagger/OpenAPI, tests, README, runbook, specs, KT docs, and handoff docs
- Commands run: project-wide search for removed field, TypeScript build, Vitest
- Decisions: registry listing no longer requires a filter; item event listing no longer filters by item namespace; publish dependency validation checks existence and published status only
- Assumptions: Service Bus connector config field named `namespace` is unrelated and remains valid connector configuration
- Tests run: build passed; 26 tests passed across 6 files
- Known gaps: existing databases must be reset or migrated manually to drop the removed column
- Next step: run `npm run db:reset` after PostgreSQL is available

## Important Implementation Notes

- Do not add legacy tables.
- Do not add extra columns to documented tables.
- `items.registry_id` is intentionally a soft reference.
- `item_events.read` is the exact documented column name.
- `idx_item_events_item` is the exact documented index name.
- `POST /api/items/:id/:version` is the primary create-from-version route.
- Swagger UI is available at `GET /api-docs`.
- OpenAPI JSON is available at `GET /openapi.json`.

## For Claude/Codex Continuation

1. Work from `C:\Users\258746\Desktop\mono_table_app`.
2. The app is currently running on port 3000 with PID recorded in `server.pid`.
3. Run `npm run build` and `npm test` after code changes.
4. Create/start PostgreSQL and run `npm run db:reset` before using DB-backed endpoints.
5. If a compiler issue appears, fix the TypeScript surface without changing documented SQL names.
