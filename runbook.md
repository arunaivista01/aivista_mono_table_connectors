# Runbook

## Prerequisites

- Node.js with npm
- PostgreSQL 14 or later, or access to Azure Database for PostgreSQL / another external PostgreSQL service
- PowerShell
- Podman for container verification

## Setup And Run

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run dev
```

Before starting, set database values in `.env`. Use `DATABASE_URL` for Azure PostgreSQL or another external service, or use the discrete `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` settings. Keep `AUTO_MIGRATE=true` for new environments so missing tables are created automatically.

Build and test:

```powershell
npm run build
npm test
```

## Spec-Driven Development Workflow

Before changing behavior, update the Spec Kit artifacts:

1. Read `.specify/memory/constitution.md`.
2. Update or create a spec under `specs/`.
3. Clarify requirements and acceptance criteria.
4. Update the implementation plan.
5. Update tasks.
6. Implement only after the spec and tasks agree.
7. Run `npm run build` and `npm test`.
8. Update `Readme.md`, `specs.md`, `runbook.md`, `Agents.md`, and KT docs.

The baseline spec for the completed connector-only backend is `specs/001-connector-registry-api-baseline/spec.md`.

## Swagger UI

```powershell
$baseUrl = $env:PUBLIC_BASE_URL
if (-not $baseUrl) { $baseUrl = "http://localhost:3000" }
$docsPath = $env:API_DOCS_PATH
if (-not $docsPath) { $docsPath = "/api-docs" }
Start-Process "$baseUrl$docsPath"
```

`GET /` intentionally returns 404. Agent catalog and provider model endpoints are intentionally removed.

## Podman Run

The Podman workflow builds the app image, starts local PostgreSQL when no external database URL is supplied, resets/seeds the connector database by default, and runs the API container.

```powershell
cd C:\Users\258746\Desktop\mono_table_app
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-up.ps1
```

Open:

```powershell
$baseUrl = $env:PUBLIC_BASE_URL
if (-not $baseUrl) { $baseUrl = "http://localhost:3000" }
$docsPath = $env:API_DOCS_PATH
if (-not $docsPath) { $docsPath = "/api-docs" }
Start-Process "$baseUrl$docsPath"
```

Stop containers:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-down.ps1
```

The PostgreSQL named volume is preserved by the stop script. Set `DATABASE_URL` or `ITEMREGISTRY_DATABASE_URL` to use Azure PostgreSQL or another external database instead of the local DB container. Set `ITEMREGISTRY_RESET_ON_START=false` to run only the idempotent schema migration.

## Connector Workflow

Initialize shared values:

```powershell
$baseUrl = $env:PUBLIC_BASE_URL
if (-not $baseUrl) { $baseUrl = "http://localhost:3000" }
$actor = $env:DEFAULT_ACTOR
if (-not $actor) { $actor = "beta_user" }
```

Health:

```powershell
curl.exe "$baseUrl/health"
```

Connector catalog:

```powershell
curl.exe "$baseUrl/api/catalog/connectors"
```

Create registry:

```powershell
curl.exe -X POST "$baseUrl/api/registries" `
  -H "Content-Type: application/json" `
  -d "{\"id\":\"reg_demo\",\"name\":\"Demo Registry\",\"author\":\"$actor\"}"
```

Create connector:

```powershell
curl.exe -X POST "$baseUrl/api/connectors" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_demo\",\"name\":\"Claims Service Bus\",\"sub_type\":\"service-bus\",\"config\":{\"namespace\":\"claims.servicebus.windows.net\",\"topic\":\"claims\",\"auth\":{\"type\":\"managed_identity\"}}}"
```

List connectors:

```powershell
curl.exe "$baseUrl/api/connectors?registry_id=reg_demo"
curl.exe "$baseUrl/api/connectors?registry_id=reg_demo&status=DRAFT,PUBLISHED"
curl.exe "$baseUrl/api/connectors?registry_id=reg_demo&config_key=namespace"
```

Get connector:

```powershell
curl.exe "$baseUrl/api/connectors/service_bus_conn_x7k2/1?registry_id=reg_default"
```

Publish connector:

```powershell
curl.exe -X POST "$baseUrl/api/connectors/service_bus_conn_x7k2/1/publish" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"user_id\":\"$actor\"}"
```

Get versions:

```powershell
curl.exe "$baseUrl/api/connectors/service_bus_conn_x7k2/versions?registry_id=reg_default"
```

Create from version:

```powershell
curl.exe -X POST "$baseUrl/api/connectors/service_bus_conn_x7k2/1" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\"}"
```

Update connector:

```powershell
curl.exe -X PATCH "$baseUrl/api/connectors/mcp_connector_m1/1" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"config\":{\"url\":\"https://mcp.example.internal/v2\"}}"
```

Delete connector:

```powershell
curl.exe -X DELETE "$baseUrl/api/connectors/mcp_connector_m1/1?registry_id=reg_default"

curl.exe -X POST "$baseUrl/api/connectors/delete" `
  -H "Content-Type: application/json" `
  -d "{\"id\":\"mcp_connector_m1\",\"version\":1,\"registry_id\":\"reg_default\"}"
```

Item events:

```powershell
curl.exe "$baseUrl/api/item-events"
curl.exe -X PATCH "$baseUrl/api/item-events/<event_id>"
```

## Notes

- Connector APIs require `registry_id`.
- Connector dependencies must always be `[]`.
- Connector publish leaves `runtime_ref` as `NULL`.
- `item_events` logs publish outcomes only: `publish_succeeded` and `publish_failed`.
- If the database already exists from the broader app and should be replaced, run `npm run db:reset`. Otherwise, use `AUTO_MIGRATE=true` to create only missing tables.
- Runtime values are configured through `.env` and environment variables; do not edit source code for database, catalog, docs, provider, or default actor changes.
- Do not run Spec Kit `--force` initialization unless the generated scaffold overwrite risk has been reviewed.
