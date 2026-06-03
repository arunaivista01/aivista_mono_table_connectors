# Connector Registry API

Connector-only backend built on the mono-table `items` persistence model. The public API surface is `/api/connectors`; connector rows are stored in `items` with `type = 'connector'`.

There is no `connectors` table and no legacy registry/item mapping table. Agents and workflows are out of active scope.

## Active Features

- Connector CRUD and versioning through `/api/connectors`
- Connector publish simulation
- Connector config validation against `config/connector.yml`
- `validate_schema(config, schema)` backed by AJV
- Raw PostgreSQL migration for `registries`, `items`, and `item_events`
- Connector-only seed data
- Swagger UI at `/api-docs`
- Item events as publish outcome logs

## Spec Kit Baseline

Spec-Driven Development governance is captured in:

- `.specify/memory/constitution.md`
- `specs/001-connector-registry-api-baseline/spec.md`
- `specs/001-connector-registry-api-baseline/plan.md`
- `specs/001-connector-registry-api-baseline/tasks.md`
- `specs/001-connector-registry-api-baseline/quickstart.md`

Future behavior changes should start by updating or creating a spec, then updating the plan and tasks before implementation. The baseline freezes the connector-only API and the PostgreSQL mono-table model as the regression contract.

The Spec Kit CLI is installed, but in-place initialization was not run with `--force` because this repository is already populated. To merge the generated scaffold later, review overwrite risk and run:

```powershell
uvx --from git+https://github.com/github/spec-kit.git specify init --here
```

If Spec Kit requires a force merge in this non-empty directory, run this only intentionally:

```powershell
uvx --from git+https://github.com/github/spec-kit.git specify init --here --force
```

## Architecture

```mermaid
flowchart LR
  Client["Client/API Consumer"] --> Routes["Express Routes"]
  Routes --> ConnectorController["Connector Controller"]
  ConnectorController --> ConnectorService["Connector Service"]
  ConnectorService --> ItemsRepository["Items Repository"]
  ItemsRepository --> PostgreSQL["PostgreSQL"]
  ConnectorController --> ValidationService["Validation Service"]
  ValidationService --> ConnectorYml["config/connector.yml"]
```

## Data Model

```mermaid
flowchart LR
  Registries["registries"] -. "registry_id soft reference" .-> Items["items where type = connector<br/>PK (id, version)<br/>dependencies JSONB, connector rule = []"]
  Items --> Events["item_events<br/>publish_succeeded / publish_failed"]
```

## Connector Lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PUBLISHING
  PUBLISHING --> PUBLISHED
  PUBLISHING --> ERROR
  ERROR --> PUBLISHING
  DRAFT --> DELETED
  ERROR --> DELETED
```

## Publish Flow

```mermaid
flowchart TD
  Request["POST /api/connectors/{id}/{version}/publish"] --> Registry["Require registry_id"]
  Registry --> Validate["validate_schema using config/connector.yml"]
  Validate --> Dependencies["Verify dependencies = []"]
  Dependencies --> Publishing["Set PUBLISHING and return 202"]
  Publishing --> Simulated["Simulated validation"]
  Simulated --> Result{"Failure flag?"}
  Result -->|no| Published["Set PUBLISHED, runtime_ref remains null"]
  Result -->|yes| Error["Set ERROR and status_detail"]
  Published --> SuccessEvent["item_events publish_succeeded"]
  Error --> FailureEvent["item_events publish_failed"]
```

## Create And Version Flow

```mermaid
flowchart TD
  NoId["POST /api/connectors without id"] --> NewV1["Generate id, create DRAFT v1"]
  WithId["POST /api/connectors with id"] --> Latest{"Latest status"}
  Latest -->|DRAFT or ERROR| UpdateSame["Update same version"]
  Latest -->|PUBLISHED| NewVersion["Create DRAFT v + 1"]
  Explicit["POST /api/connectors/{id}/{version}"] --> FromPublished["Create from PUBLISHED source"]
```

## API List

- `GET /health`
- `GET /api-docs`
- `GET /openapi.json`
- `GET /api/catalog/connectors`
- `POST /api/registries`
- `GET /api/registries`
- `GET /api/registries/{id}`
- `DELETE /api/registries/{id}`
- `POST /api/connectors`
- `GET /api/connectors?registry_id=reg_default`
- `GET /api/connectors/{id}/{version}?registry_id=reg_default`
- `GET /api/connectors/{id}/versions?registry_id=reg_default`
- `PATCH /api/connectors/{id}/{version}`
- `DELETE /api/connectors/{id}/{version}?registry_id=reg_default`
- `POST /api/connectors/delete`
- `POST /api/connectors/{id}/{version}`
- `POST /api/connectors/{id}/{version}/publish`
- `GET /api/item-events`
- `PATCH /api/item-events/{id}`

Removed from active public API:

- `GET /`
- `GET /api/catalog/agents`
- `GET /api/catalog/provider-models`
- generic `/api/items` routes

## Setup

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run db:reset
npm run dev
```

## Podman

Run the full container stack:

```powershell
cd C:\Users\258746\Desktop\mono_table_app
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-up.ps1
```

This builds `itemregistry-api:local`, starts a PostgreSQL 16 container, resets/seeds the app tables, and runs the API at [http://localhost:3000](http://localhost:3000).

Stop containers:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-down.ps1
```

## Test

```powershell
npm run build
npm test
```

## Swagger

Open:

[http://localhost:3000/api-docs](http://localhost:3000/api-docs)

OpenAPI JSON:

[http://localhost:3000/openapi.json](http://localhost:3000/openapi.json)

## Connector Curl Workflow

```powershell
curl.exe http://localhost:3000/health

curl.exe http://localhost:3000/api/catalog/connectors

curl.exe -X POST http://localhost:3000/api/registries `
  -H "Content-Type: application/json" `
  -d "{\"id\":\"reg_demo\",\"name\":\"Demo Registry\",\"author\":\"beta_user\"}"

curl.exe -X POST http://localhost:3000/api/connectors `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_demo\",\"name\":\"Claims Service Bus\",\"sub_type\":\"service-bus\",\"config\":{\"namespace\":\"claims.servicebus.windows.net\",\"topic\":\"claims\",\"auth\":{\"type\":\"managed_identity\"}}}"

curl.exe "http://localhost:3000/api/connectors?registry_id=reg_demo"

curl.exe "http://localhost:3000/api/connectors/service_bus_conn_x7k2/1?registry_id=reg_default"

curl.exe -X POST http://localhost:3000/api/connectors/service_bus_conn_x7k2/1/publish `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"user_id\":\"beta_user\"}"

curl.exe "http://localhost:3000/api/connectors/service_bus_conn_x7k2/versions?registry_id=reg_default"

curl.exe -X POST http://localhost:3000/api/connectors/service_bus_conn_x7k2/1 `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\"}"

curl.exe -X PATCH http://localhost:3000/api/connectors/mcp_connector_m1/1 `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"config\":{\"url\":\"https://mcp.example.internal/v2\"}}"

curl.exe -X DELETE "http://localhost:3000/api/connectors/mcp_connector_m1/1?registry_id=reg_default"

curl.exe http://localhost:3000/api/item-events
```

## Feature Matrix

| Feature | Status | Endpoint/File |
|---|---|---|
| Connector APIs | Complete | `/api/connectors` |
| Connector catalog | Complete | `/api/catalog/connectors` |
| Registry APIs | Complete | `/api/registries` |
| Publish simulation | Complete | `/api/connectors/{id}/{version}/publish` |
| Publish outcome events | Complete | `/api/item-events` |
| Swagger UI | Complete | `/api-docs` |
| Podman container stack | Complete | `Containerfile`, `scripts/podman-up.ps1` |
| Agent/workflow APIs | Out of active scope | Not exposed |

## Traceability

| Requirement | Implementation | Validation |
|---|---|---|
| No connectors table | `migrations/001_init.sql` | schema review |
| Store connectors in `items` | `src/services/connectors.service.ts` | connector service tests |
| Require `registry_id` | `connectors.service.ts` | tests |
| Enforce dependencies `[]` | `validation.service.ts` | tests |
| Validate YAML schema | `validate_schema` | validation tests |
| Publish writes events | `connectors.service.ts` | tests |
| Swagger connector-only | `src/config/openapi.ts` | app tests |
