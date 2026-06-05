# Runbook

## Local Start

1. Create and activate `.venv`.
2. Install with `pip install -e ".[dev]"`.
3. Copy `.env.example` to `.env`.
4. Configure PostgreSQL.
5. Start with `uvicorn app.main:app --host 0.0.0.0 --port 3000 --reload`.

## PostgreSQL

Use `DATABASE_URL` for external databases. It overrides `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`.

For managed PostgreSQL, including Azure PostgreSQL:

```env
DATABASE_URL=postgresql://user:password@host:5432/dbname
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=true
AUTO_MIGRATE=true
```

Set `DB_SSL_REJECT_UNAUTHORIZED=false` only when the environment intentionally trusts the network/certificate path outside normal CA validation.

## Automatic Migration

When `AUTO_MIGRATE=true`, the API reads `DB_MIGRATION_FILE` and applies the raw SQL before serving traffic. Existing tables and indexes are skipped. The migration creates only `registries`, `items`, and `item_events`.

## Smoke Checks

```powershell
curl.exe http://localhost:3000/health
curl.exe http://localhost:3000/api-docs
curl.exe http://localhost:3000/openapi.json
curl.exe http://localhost:3000/api/catalog/connectors
```

Removed route checks:

```powershell
curl.exe http://localhost:3000/
curl.exe http://localhost:3000/api/catalog/agents
curl.exe http://localhost:3000/api/catalog/provider-models
curl.exe http://localhost:3000/api/items
```

Each removed route should return 404 and should not appear in `/openapi.json`.

## Swagger Try It Out

Swagger defaults to the same-origin server entry (`/`) so browser requests target the host that opened `/api-docs`. This avoids `localhost` versus `127.0.0.1` mismatches. `PUBLIC_BASE_URL` remains the second OpenAPI server entry for deployed tooling metadata.

## Quality Gates

```powershell
ruff check .
pytest
```

For container-impacting changes, also run `scripts/podman-up.ps1` and verify health, docs, OpenAPI JSON, and connector catalog.

## Operational Notes

- Do not add a `connectors` table.
- Do not mount generic `/api/items`.
- Keep `config/connector.yml` as the default catalog filename.
- Keep `item_events.read` and `item_events.event_type` exact.
- Connector publish is simulated; no cloud or connector network calls run in this baseline.
