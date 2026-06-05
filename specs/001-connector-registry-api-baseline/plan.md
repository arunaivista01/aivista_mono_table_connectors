# Implementation Plan: Connector Registry API Baseline

## Stack

- Python 3.12+
- FastAPI
- Uvicorn
- PostgreSQL
- asyncpg
- Raw SQL migration
- Pydantic v2
- PyYAML
- jsonschema
- pydantic-settings
- pytest
- httpx/TestClient
- ruff
- Podman-compatible containerization

## Architecture

- `app/main.py` builds the application and service container.
- `app/config` contains environment and OpenAPI settings.
- `app/db` contains the asyncpg pool and migration startup hook.
- `app/routes` contains thin FastAPI route handlers.
- `app/services` enforces business rules.
- `app/repositories` owns persistence.
- `app/models` defines domain and API contracts.
- `migrations/001_init.sql` is the raw idempotent PostgreSQL migration.

## Technical Decisions

- Connector-specific APIs are public.
- Mono-table `items` remains the persistence model.
- No `connectors` table.
- No public `/api/items`.
- No agent/workflow/provider-model public routes.
- Connector publish is simulated with FastAPI background tasks.
- `item_events` logs publish outcomes.
- Runtime settings are environment-backed.

## Quality Gates

- `ruff check .`
- `pytest`
- app startup
- `/health`
- `/api-docs`
- `/openapi.json`
- `/api/catalog/connectors`
