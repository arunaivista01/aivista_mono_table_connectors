# Tasks: Connector Registry API Baseline

## Phase 1 - Spec Kit Scaffold

- [x] Create constitution.
- [x] Create baseline spec directory.
- [x] Create API contract, data model, quickstart, research, plan, and tasks.

## Phase 2 - FastAPI Implementation

- [x] Add settings and normalized error handling.
- [x] Add raw PostgreSQL migration.
- [x] Add connector catalog YAML.
- [x] Add repositories.
- [x] Add services.
- [x] Add routes and OpenAPI docs.
- [x] Add Podman files.

## Phase 3 - Quality Gates

- [x] Run `ruff check .`.
- [x] Run `pytest`.
- [x] Start app locally.
- [x] Smoke check `/health`.
- [x] Smoke check `/api-docs`.
- [x] Smoke check `/openapi.json`.
- [x] Smoke check `/api/catalog/connectors`.
- [ ] Podman verification blocked by local container registry TLS certificate trust.

## Phase 4 - Publish

- [ ] Commit branch `arun_fastapi_build`.
- [ ] Push branch to GitHub.
