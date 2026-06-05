# AIVista Connector Registry API

FastAPI rebuild of the connector-only mono-table backend. The public item API is `/api/connectors`; connector versions are persisted in PostgreSQL `items` rows with `type = 'connector'`.

## Scope

Active routes:

- `GET /health`
- `GET /api-docs`
- `GET /openapi.json`
- `GET /api/catalog/connectors`
- `POST /api/registries`
- `GET /api/registries`
- `GET /api/registries/{id}`
- `DELETE /api/registries/{id}`
- `POST /api/connectors`
- `GET /api/connectors`
- `GET /api/connectors/{id}/{version}`
- `GET /api/connectors/{id}/versions`
- `PATCH /api/connectors/{id}/{version}`
- `DELETE /api/connectors/{id}/{version}`
- `POST /api/connectors/delete`
- `POST /api/connectors/{id}/{version}`
- `POST /api/connectors/{id}/{version}/publish`
- `GET /api/item-events`
- `PATCH /api/item-events/{id}`

Removed routes stay unmounted and return 404:

- `GET /`
- `GET /api/catalog/agents`
- `GET /api/catalog/provider-models`
- generic `/api/items` routes

## Data Model

The raw SQL migration creates exactly these app tables:

- `registries`
- `items`
- `item_events`

There is no `connectors` table. `items.registry_id` is required but remains a soft reference. `item_events(item_id, item_version)` references `items(id, version)` with `ON DELETE CASCADE`.

## Setup

```powershell
cd C:\Users\258746\Desktop\aivista_mono_table_connectors_fastapi
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item .env.example .env
```

Configure `.env` for PostgreSQL. `DATABASE_URL` takes precedence over discrete `DB_*` values. For Azure PostgreSQL or another managed service, set `DATABASE_URL`, `DB_SSL=true`, and tune `DB_SSL_REJECT_UNAUTHORIZED` for the certificate policy.

## Run

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 3000 --reload
```

With `AUTO_MIGRATE=true`, startup applies `migrations/001_init.sql` before listening. The migration is idempotent and uses `CREATE TABLE IF NOT EXISTS` plus `CREATE INDEX IF NOT EXISTS`.

Smoke checks:

```powershell
curl.exe http://localhost:3000/health
curl.exe http://localhost:3000/api/catalog/connectors
curl.exe http://localhost:3000/openapi.json
```

Swagger UI is available at `http://localhost:3000/api-docs`. The first OpenAPI server entry is same-origin (`/`) so "Try it out" calls use whichever host opened Swagger, such as `localhost` or `127.0.0.1`. `PUBLIC_BASE_URL` is still included as a second server entry for deployed metadata.

## Tests

```powershell
ruff check .
pytest
```

The default tests use in-memory fakes for service behavior and do not require live PostgreSQL. Add a database URL and run the app with `AUTO_MIGRATE=true` for live database smoke checks.

## Podman

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-up.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-down.ps1
```

`podman-up.ps1` builds the image, starts PostgreSQL 16 when no external `DATABASE_URL` or `ITEMREGISTRY_DATABASE_URL` exists, enables automatic migrations, exposes the API on port `3000`, and waits for `/health`.

## Connector Catalog

The default active catalog is `config/connector.yml`. `config/connector.yaml` is intentionally not used. `GET /api/catalog/connectors` returns the parsed YAML, and connector validation uses each subtype `config_schema`.

Callers may not provide `sub_type_version`; the server resolves it from the catalog. Connector dependencies must be omitted or `[]`.

## Publish Simulation

`POST /api/connectors/{id}/{version}/publish` accepts only `DRAFT` or `ERROR` connectors in an active registry. It immediately sets `PUBLISHING`, returns `202`, then runs a FastAPI background task. Success sets `PUBLISHED`, leaves `runtime_ref = NULL`, and writes `publish_succeeded`. Failure sets `ERROR`, writes `status_detail`, and creates `publish_failed`.

## Spec Kit

Spec artifacts live under `.specify/` and `specs/001-connector-registry-api-baseline/`. Future behavior changes should start by updating the spec, plan, tasks, and contract before implementation.
