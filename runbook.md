# Runbook

## Prerequisites

- Node.js with npm
- PostgreSQL
- PowerShell

## Setup And Run

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run db:reset
npm run dev
```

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
Start-Process http://localhost:3000/api-docs
```

`GET /` intentionally returns 404. Agent catalog and provider model endpoints are intentionally removed.

## Podman Run

The Podman workflow builds the app image, starts PostgreSQL, resets/seeds the connector database, and runs the API container.

```powershell
cd C:\Users\258746\Desktop\mono_table_app
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-up.ps1
```

Open:

```powershell
Start-Process http://localhost:3000/api-docs
```

Stop containers:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-down.ps1
```

The PostgreSQL named volume `itemregistry-pgdata` is preserved by the stop script. The start script runs `dist/scripts/reset.js`, so the app tables are reset and seeded each time it starts the stack.

## Connector Workflow

Health:

```powershell
curl.exe http://localhost:3000/health
```

Connector catalog:

```powershell
curl.exe http://localhost:3000/api/catalog/connectors
```

Create registry:

```powershell
curl.exe -X POST http://localhost:3000/api/registries `
  -H "Content-Type: application/json" `
  -d "{\"id\":\"reg_demo\",\"name\":\"Demo Registry\",\"author\":\"beta_user\"}"
```

Create connector:

```powershell
curl.exe -X POST http://localhost:3000/api/connectors `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_demo\",\"name\":\"Claims Service Bus\",\"sub_type\":\"service-bus\",\"config\":{\"namespace\":\"claims.servicebus.windows.net\",\"topic\":\"claims\",\"auth\":{\"type\":\"managed_identity\"}}}"
```

List connectors:

```powershell
curl.exe "http://localhost:3000/api/connectors?registry_id=reg_demo"
curl.exe "http://localhost:3000/api/connectors?registry_id=reg_demo&status=DRAFT,PUBLISHED"
curl.exe "http://localhost:3000/api/connectors?registry_id=reg_demo&config_key=namespace"
```

Get connector:

```powershell
curl.exe "http://localhost:3000/api/connectors/service_bus_conn_x7k2/1?registry_id=reg_default"
```

Publish connector:

```powershell
curl.exe -X POST http://localhost:3000/api/connectors/service_bus_conn_x7k2/1/publish `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"user_id\":\"beta_user\"}"
```

Get versions:

```powershell
curl.exe "http://localhost:3000/api/connectors/service_bus_conn_x7k2/versions?registry_id=reg_default"
```

Create from version:

```powershell
curl.exe -X POST http://localhost:3000/api/connectors/service_bus_conn_x7k2/1 `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\"}"
```

Update connector:

```powershell
curl.exe -X PATCH http://localhost:3000/api/connectors/mcp_connector_m1/1 `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"config\":{\"url\":\"https://mcp.example.internal/v2\"}}"
```

Delete connector:

```powershell
curl.exe -X DELETE "http://localhost:3000/api/connectors/mcp_connector_m1/1?registry_id=reg_default"

curl.exe -X POST http://localhost:3000/api/connectors/delete `
  -H "Content-Type: application/json" `
  -d "{\"id\":\"mcp_connector_m1\",\"version\":1,\"registry_id\":\"reg_default\"}"
```

Item events:

```powershell
curl.exe http://localhost:3000/api/item-events
curl.exe -X PATCH http://localhost:3000/api/item-events/<event_id>
```

## Notes

- Connector APIs require `registry_id`.
- Connector dependencies must always be `[]`.
- Connector publish leaves `runtime_ref` as `NULL`.
- `item_events` logs publish outcomes only: `publish_succeeded` and `publish_failed`.
- If the database already exists from the broader app, run `npm run db:reset`.
- Do not run Spec Kit `--force` initialization unless the generated scaffold overwrite risk has been reviewed.
