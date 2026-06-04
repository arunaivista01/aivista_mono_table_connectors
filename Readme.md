# Connector Registry API

Connector-only backend built on the mono-table `items` persistence model. The public API surface is `/api/connectors`; connector rows are stored in `items` with `type = 'connector'`.

There is no `connectors` table and no legacy registry/item mapping table. Agents and workflows are out of active scope.

## Active Features

- Connector CRUD and versioning through `/api/connectors`
- Connector publish simulation
- Connector config validation against the configured connector catalog
- `validate_schema(config, schema)` backed by AJV
- Raw PostgreSQL migration for `registries`, `items`, and `item_events`
- Automatic idempotent table creation when `AUTO_MIGRATE=true`
- Environment-backed runtime configuration for database, catalog, docs, provider, and default actor settings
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
  ValidationService --> ConnectorYml["Configured connector catalog"]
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
  Registry --> Validate["validate_schema using connector catalog"]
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

## Prerequisites

- Node.js with npm
- PostgreSQL 14 or later, or access to Azure Database for PostgreSQL / another external PostgreSQL service
- PowerShell for the included scripts
- Podman only when using the container workflow

## Configuration

Copy `.env.example` to `.env` and update values for the target environment. Runtime behavior should be changed through environment variables, not source edits.

| Setting | Purpose |
|---|---|
| `DATABASE_URL` | Full PostgreSQL connection string for local, Azure PostgreSQL, or another external PostgreSQL database |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Alternative discrete database settings when `DATABASE_URL` is not used |
| `DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED` | SSL options for managed databases such as Azure PostgreSQL |
| `AUTO_MIGRATE` | Runs the idempotent schema migration before the API listens |
| `DB_MIGRATION_FILE` | Migration SQL file used by startup and `db:migrate` |
| `CONFIG_DIR`, `CONNECTOR_CATALOG_FILE`, `CONNECTOR_CATALOG_PATH` | Connector catalog location |
| `REQUIRED_CONNECTOR_SUBTYPES` | Comma-separated connector subtype keys that must exist at startup |
| `ACTIVE_PROVIDER` | Provider family used to choose publish handler metadata |
| `DEFAULT_ACTOR` | Default author/user when a request omits one |
| `PUBLIC_BASE_URL`, `OPENAPI_JSON_PATH`, `API_DOCS_PATH` | Public API URLs used by Swagger/OpenAPI |

For Azure PostgreSQL, set `DATABASE_URL` to the Azure connection string and set `DB_SSL=true`. Use `DB_SSL_REJECT_UNAUTHORIZED=false` only when the runtime cannot validate the server certificate chain.

## Setup

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run dev
```

With `AUTO_MIGRATE=true`, the API creates missing tables automatically on startup. Existing tables are skipped by the idempotent migration. Use `npm run db:reset` only when you intentionally want to drop and reseed the app tables.

## Podman

Run the full container stack:

```powershell
cd C:\Users\258746\Desktop\mono_table_app
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-up.ps1
```

This builds the configured app image, starts a PostgreSQL 16 container when no external `DATABASE_URL` is supplied, resets/seeds the app tables by default, and runs the API at the configured host port.

For external PostgreSQL, set `DATABASE_URL` or `ITEMREGISTRY_DATABASE_URL` before running the script. Set `ITEMREGISTRY_RESET_ON_START=false` to apply only the idempotent schema migration instead of resetting and seeding.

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

Open the configured docs URL. With the sample `.env`, this is:

[http://localhost:3000/api-docs](http://localhost:3000/api-docs)

OpenAPI JSON:

[http://localhost:3000/openapi.json](http://localhost:3000/openapi.json)

## Connector Curl Workflow

```powershell
$baseUrl = $env:PUBLIC_BASE_URL
if (-not $baseUrl) { $baseUrl = "http://localhost:3000" }
$actor = $env:DEFAULT_ACTOR
if (-not $actor) { $actor = "beta_user" }

curl.exe "$baseUrl/health"

curl.exe "$baseUrl/api/catalog/connectors"

curl.exe -X POST "$baseUrl/api/registries" `
  -H "Content-Type: application/json" `
  -d "{\"id\":\"reg_demo\",\"name\":\"Demo Registry\",\"author\":\"$actor\"}"

curl.exe -X POST "$baseUrl/api/connectors" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_demo\",\"name\":\"Claims Service Bus\",\"sub_type\":\"service-bus\",\"config\":{\"namespace\":\"claims.servicebus.windows.net\",\"topic\":\"claims\",\"auth\":{\"type\":\"managed_identity\"}}}"

curl.exe "$baseUrl/api/connectors?registry_id=reg_demo"

curl.exe "$baseUrl/api/connectors/service_bus_conn_x7k2/1?registry_id=reg_default"

curl.exe -X POST "$baseUrl/api/connectors/service_bus_conn_x7k2/1/publish" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"user_id\":\"$actor\"}"

curl.exe "$baseUrl/api/connectors/service_bus_conn_x7k2/versions?registry_id=reg_default"

curl.exe -X POST "$baseUrl/api/connectors/service_bus_conn_x7k2/1" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\"}"

curl.exe -X PATCH "$baseUrl/api/connectors/mcp_connector_m1/1" `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_default\",\"config\":{\"url\":\"https://mcp.example.internal/v2\"}}"

curl.exe -X DELETE "$baseUrl/api/connectors/mcp_connector_m1/1?registry_id=reg_default"

curl.exe "$baseUrl/api/item-events"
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
| Runtime configuration | `src/config/env.ts` | build/tests and Podman smoke checks |
| Automatic table creation | `src/db/schema.ts`, `migrations/001_init.sql` | startup migration and `db:migrate` |
