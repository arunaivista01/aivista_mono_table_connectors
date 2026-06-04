# Handoff

## Current Status

The backend in `C:\Users\258746\Desktop\mono_table_app` has been converted to a connector-only public API app. It still uses the mono-table PostgreSQL design with `registries`, `items`, and `item_events`. Connector versions are stored in `items` with `type = 'connector'`.

The namespace field has been removed from schema, services, Swagger, tests, and docs. Static verification should continue to treat Service Bus connector config property `namespace` as valid connector configuration and not as the removed application field.

## Spec Kit Baseline Status

Spec Kit baseline artifacts have been added manually for the existing completed app:

- `.specify/memory/constitution.md`
- `.specify/templates/README.md`
- `specs/001-connector-registry-api-baseline/spec.md`
- `specs/001-connector-registry-api-baseline/plan.md`
- `specs/001-connector-registry-api-baseline/tasks.md`
- `specs/001-connector-registry-api-baseline/quickstart.md`
- `specs/001-connector-registry-api-baseline/contracts/api-contract.md`
- `specs/001-connector-registry-api-baseline/data-model.md`
- `specs/001-connector-registry-api-baseline/research.md`

The Spec Kit CLI is available, but `specify init --here --integration codex --script ps` aborted because the directory is non-empty and requested confirmation before merging generated files. Do not run `--force` unless overwrite risk has been reviewed.

## Batch Log

### Batch 0 - Inspect/create project
- Status: Complete
- Files changed: project folders created under `C:\Users\258746\Desktop\mono_table_app`
- Decisions: used the Desktop folder requested by the requirement rather than the initial Documents working folder
- Tests run: none
- Known gaps: none

### Batch 1 - App skeleton and environment config
- Status: Complete
- Files changed: `package.json`, `tsconfig.json`, `.env.example`, `src/app.ts`, `src/server.ts`, `src/config/env.ts`, middleware and type files, `scripts/run-node.ps1`
- Decisions: Express routes/controllers/services/repositories split; dotenv loads app config
- Tests run: build and test commands during implementation
- Known gaps: local PostgreSQL must be provided by the developer/user

### Batch 2 - PostgreSQL raw SQL schema migration
- Status: Complete
- Files changed: `migrations/001_init.sql`
- Decisions: exact documented DDL and index names; no migration ledger
- Known gaps: run `npm run db:migrate` after configuring local PostgreSQL

### Batch 3 - Seed data
- Status: Complete
- Files changed: `seeds/seed.sql`
- Decisions: seed data later refreshed to connector-only rows
- Known gaps: rerunning seed without reset can hit duplicate keys

### Batch 4 - YAML files
- Status: Complete
- Files changed: `config/connector.yml`
- Decisions: used `.yml` filename exactly; inactive agent/provider YAML files were later removed during connector-only cleanup
- Known gaps: no dynamic YAML modification by design

### Batch 5 - YAML loader and validation services
- Status: Complete
- Files changed: `src/services/catalog.service.ts`, `src/services/validation.service.ts`
- Decisions: AJV 2020 with `strict: false`; later exported `validate_schema(config, schema)` for connector validation
- Known gaps: provider mapping placeholders are loaded raw and are not public API output now

### Batch 6 - Registry APIs
- Status: Complete
- Files changed: registry repository, service, controller, and routes
- Decisions: soft delete now blocks active connector items
- Known gaps: no auth layer

### Batch 7 - Original generic item APIs
- Status: Complete
- Files changed: item repository, service, controller, and routes
- Current state: generic `/api/items` routes are no longer mounted publicly

### Batch 8 - Original create-from-version API
- Status: Complete
- Files changed: original item service/controller/routes
- Current state: connector-specific create-from-version is public at `POST /api/connectors/:id/:version`

### Batch 9 - Original publish simulation API
- Status: Complete
- Files changed: original publish service and repository update methods
- Current state: connector-specific publish is public at `POST /api/connectors/:id/:version/publish`

### Batch 10 - Item events APIs
- Status: Complete
- Files changed: item events repository, service, controller, and routes
- Decisions: item events remain public because connector publish outcomes use them

### Batch 11 - Catalog APIs
- Status: Complete
- Files changed: catalog controller and routes
- Current state: only `GET /api/catalog/connectors` remains public

### Batch 12 - Tests
- Status: Complete
- Files changed: `tests/*.test.ts`
- Decisions: tests avoid live PostgreSQL where practical by using in-memory fakes
- Known gaps: PostgreSQL-backed API integration tests still require a running local PostgreSQL database

### Batch 13 - Documentation, diagrams, walkthrough, runbook, traceability, and Swagger UI
- Status: Complete
- Files changed: `specs.md`, `KT/Requirements.md`, `KT/Handoff.md`, `KT/code-walkthrough.md`, `Agents.md`, `Readme.md`, `runbook.md`, `src/config/openapi.ts`, `src/routes/docs.routes.ts`, `src/app.ts`, `tests/app.test.ts`
- Tests run: build, tests, health check, Swagger UI check, OpenAPI check
- Known gaps: database-backed endpoints need PostgreSQL available

### Change - Remove namespace field
- Status: Complete
- Files changed: schema, seed data, services, repositories, Swagger/OpenAPI, tests, README, runbook, specs, KT docs, and handoff docs
- Decisions: registry listing no longer requires a namespace filter; item event listing no longer filters by item namespace
- Tests run: build and Vitest passed at the time of change
- Known gaps: existing databases must be reset or migrated manually to drop the removed column

### Batch 14 - Connector-only public API conversion
- Status: Complete
- Files changed: `src/app.ts`, catalog controller/routes, connector controller/routes/service, item repository, registry delete checks, validation service, publish service, OpenAPI config, tests
- Decisions: `/api/connectors` is the only public item API; `registry_id` is required; connector dependencies must always be `[]`; connector publish leaves `runtime_ref = NULL`
- Removed public routes: root `/`, `/api/catalog/agents`, `/api/catalog/provider-models`, and generic `/api/items`
- Tests run: TypeScript build and Vitest passed before final documentation refresh
- Known gaps: live PostgreSQL workflow still needs local database setup

### Batch 15 - Connector-only docs, seed, Swagger, and verification
- Status: Complete
- Files changed: `Readme.md`, `runbook.md`, `specs.md`, `Agents.md`, `KT/Requirements.md`, `KT/Handoff.md`, `KT/code-walkthrough.md`, `seeds/seed.sql`, `src/config/openapi.ts`
- Decisions: documented inactive legacy/broader APIs as removed public surfaces; kept storage mono-table and connector-specific rules front and center
- Tests run: TypeScript build passed; Vitest passed with 28 tests across 5 files
- Known gaps: existing databases should run `npm run db:reset` to align seed data and removed columns

### Batch 16 - Unused code and file cleanup
- Status: Complete
- Files removed: inactive generic item/publish services, inactive catalog/provider YAML files, stale generated `dist` artifacts
- Files changed: catalog loader, validation service, item repository, type definitions, build script, and affected docs
- Decisions: kept `items.repository.ts` because connector APIs still persist through the mono-table `items`; added a clean build script so deleted source files cannot linger in `dist`
- Tests run: clean TypeScript build passed; Vitest passed with 28 tests across 5 files; live health/catalog/OpenAPI checks passed
- Known gaps: database-backed endpoints still require local PostgreSQL

### Batch 17 - Podman containerization
- Status: Complete after verification
- Files added: `Containerfile`, `.containerignore`, `scripts/podman-up.ps1`, `scripts/podman-down.ps1`
- Files changed: `package.json`, `Readme.md`, `runbook.md`, `specs.md`, `KT/Handoff.md`
- Decisions: app image uses a Node 22 Alpine build stage and a production-only runtime stage; Podman script runs PostgreSQL 16, resets/seeds app tables, and starts the API on port 3000
- Tests run: build/tests plus live Podman API checks before commit
- Known gaps: none after successful Podman verification

### Batch 18 - Spec Kit baseline governance
- Status: Complete
- Files added: `.specify/memory/constitution.md`, `.specify/templates/README.md`, and `specs/001-connector-registry-api-baseline/*`
- Files changed: `Readme.md`, `runbook.md`, `specs.md`, `Agents.md`, `KT/Handoff.md`
- Decisions: created a manual minimal Spec Kit scaffold because CLI init requested confirmation in the non-empty repository; did not run destructive or force initialization
- Tests run: Vitest passed with 28 tests across 5 files using bundled Node; `npm` was not available on PATH in this shell; build and Podman were not run because this was documentation-only and the app was not rebuilt
- Known gaps: full generated Spec Kit scaffold can be merged later with an intentional reviewed CLI run

### Batch 19 - Configuration hardening and automatic schema setup
- Status: Complete after verification
- Files changed: `src/config/env.ts`, `src/db/pool.ts`, `src/db/query.ts`, `src/db/schema.ts`, `src/server.ts`, `src/services/catalog.service.ts`, `src/services/connectors.service.ts`, `src/services/registries.service.ts`, `src/config/openapi.ts`, `src/routes/docs.routes.ts`, `migrations/001_init.sql`, scripts, `.env.example`, docs, constitution, and specs
- Decisions: database can be configured with `DATABASE_URL` or discrete `DB_*` settings; SSL/pool/catalog/docs/provider/default actor values are environment-backed; startup runs idempotent schema creation when `AUTO_MIGRATE=true`; Podman can use either local PostgreSQL or an external database URL
- Tests run: TypeScript build passed with bundled Node; Vitest passed with 28 tests across 5 files; Podman stack started after restarting the Podman machine; live smoke checks covered health, docs, OpenAPI, catalog, registries, connector create/patch/publish/delete/create-from-version, item events, and reapplying the idempotent migration against existing tables
- Known gaps: `.env` is local-only and ignored by git; production secrets must be supplied by the deployment environment

## Important Implementation Notes

- Do not add a `connectors` table.
- Do not add legacy tables.
- Do not add extra columns to documented tables.
- `items.registry_id` is intentionally a soft reference.
- `item_events.read` is the exact documented column name.
- `idx_item_events_item` is the exact documented index name.
- `/api/connectors` is the public item API surface.
- `registry_id` is required for connector APIs.
- Connector dependencies must be `[]`.
- `POST /api/connectors/:id/:version` is the connector create-from-version route.
- Swagger UI is available at `GET /api-docs`.
- OpenAPI JSON is available at `GET /openapi.json`.
- Docs and OpenAPI paths are configurable with `API_DOCS_PATH` and `OPENAPI_JSON_PATH`.
- Use `DATABASE_URL` plus `DB_SSL=true` for Azure PostgreSQL or other managed PostgreSQL services.
- Keep `AUTO_MIGRATE=true` in new environments so missing tables are created automatically.
- Use `DEFAULT_ACTOR` instead of hardcoding an application author/user.
- Future behavior changes must start from the Spec Kit constitution and a spec update.

## For Continuation

1. Work from `C:\Users\258746\Desktop\mono_table_app`.
2. Check current file changes before editing.
3. Run build and tests after code changes.
4. Configure PostgreSQL in `.env`; use automatic schema setup or run `npm run db:reset` only when reseeding is intentional.
5. If a compiler issue appears, fix the TypeScript surface without changing documented SQL names.
6. Keep the public API connector-only unless the user explicitly expands scope.
