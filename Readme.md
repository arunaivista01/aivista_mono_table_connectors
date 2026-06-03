# Mono Table App

Backend app for the new mono-table item model. Workflows, agents, and connectors are stored as versioned rows in one `items` table. Registries are UI groupings, and item subtype definitions come from static YAML files.

The registry and item schemas no longer include a namespace field. Registry, item, and event APIs list globally, with explicit filters only for registry, type, subtype, status, read state, and user where supported.

## Features

- PostgreSQL raw SQL schema
- Dummy seed data
- Static YAML catalog and connector config
- AJV config validation
- Registry APIs
- Versioned item APIs
- Create-from-version API
- Publish simulation API
- Item event APIs
- Catalog APIs
- Swagger UI for browsing and trying APIs

## Architecture Diagram

```mermaid
flowchart LR
  Client["Client/API Consumer"] --> Routes["Express Routes"]
  Routes --> Controllers["Controllers"]
  Controllers --> Services["Services"]
  Services --> Repositories["Repositories"]
  Repositories --> PostgreSQL["PostgreSQL"]
  Services --> CatalogLoader["Catalog Loader"]
  CatalogLoader --> CatalogYml["config/catalog.yml"]
  CatalogLoader --> ConnectorYml["config/connector.yml"]
  CatalogLoader --> ProviderYml["config/provider_model_mappings.yml"]
```

## Data Model Diagram

```mermaid
flowchart LR
  Registries["registries<br/>id PK"] -. "items.registry_id soft reference" .-> Items["items<br/>PK (id, version)<br/>config JSONB<br/>dependencies JSONB"]
  Items --> Events["item_events<br/>FK (item_id, item_version)"]
  Items -. "dependencies JSONB self-reference concept" .-> Items
```

## Lifecycle Diagram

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

## Publish Flow Diagram

```mermaid
flowchart TD
  Request["POST /api/items/:id/:version/publish"] --> SetPublishing["Set status PUBLISHING"]
  SetPublishing --> Accepted["Return 202 Accepted"]
  SetPublishing --> ConfigValidation["Validate config schema"]
  ConfigValidation --> DependencyValidation["Validate dependencies"]
  DependencyValidation --> Success{"Success?"}
  Success -->|yes| Published["Set PUBLISHED and runtime_ref"]
  Success -->|no| Error["Set ERROR and status_detail"]
  Published --> SuccessEvent["Insert publish_succeeded item_events row"]
  Error --> FailureEvent["Insert publish_failed item_events row"]
```

## Create-From-Version Flow Diagram

```mermaid
flowchart TD
  Source["PUBLISHED source item"] --> MaxVersion["Calculate MAX(version) + 1"]
  MaxVersion --> CopyFields["Copy type, subtype, config, dependencies, display fields"]
  CopyFields --> Registry["Resolve target registry"]
  Registry --> Draft["Create DRAFT new version"]
```

## API List

- `GET /`
- `GET /health`
- `GET /api-docs`
- `GET /openapi.json`
- `POST /api/registries`
- `GET /api/registries`
- `GET /api/registries/:id`
- `DELETE /api/registries/:id`
- `POST /api/items`
- `GET /api/items`
- `GET /api/items/:id/:version`
- `PATCH /api/items/:id/:version`
- `DELETE /api/items/:id/:version`
- `POST /api/items/:id/:version`
- `POST /api/items/:id/:version/publish`
- `GET /api/item-events`
- `PATCH /api/item-events/:id`
- `GET /api/catalog/agents`
- `GET /api/catalog/connectors`
- `GET /api/catalog/provider-models`

## Setup

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
```

Create a PostgreSQL database:

```powershell
createdb mono_table_app
```

Run migration and seed:

```powershell
npm run db:reset
```

Start the app:

```powershell
npm run dev
```

Open Swagger UI:

[http://localhost:3000/api-docs](http://localhost:3000/api-docs)

## Environment Variables

```text
PORT=3000
DATABASE_URL=postgres://postgres:postgres@localhost:5432/mono_table_app
NODE_ENV=development
ACTIVE_PROVIDER=aws_bedrock
```

## Test Instructions

```powershell
npm run build
npm test
```

## Sample Curl Workflow

```powershell
curl.exe http://localhost:3000/health

curl.exe http://localhost:3000/openapi.json

curl.exe "http://localhost:3000/api/registries"

curl.exe -X POST http://localhost:3000/api/items `
  -H "Content-Type: application/json" `
  -d "{\"name\":\"New IDP Agent\",\"description\":\"Extracts fields from documents.\",\"type\":\"agent\",\"sub_type\":\"idp_agent\",\"registry_id\":\"reg_default\",\"config\":{\"schema_ids\":[\"insurance_claim_schema\"],\"model_id\":\"claude-haiku-4-5\"},\"dependencies\":[]}"

curl.exe http://localhost:3000/api/items/idp_agent_a3f9/1

curl.exe -X POST http://localhost:3000/api/items/idp_agent_a3f9/1/publish `
  -H "Content-Type: application/json" `
  -d "{\"user_id\":\"beta_user\"}"

curl.exe -X POST http://localhost:3000/api/items/idp_agent_a3f9/1 `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_insurance\",\"author\":\"beta_user\"}"

curl.exe -X PATCH http://localhost:3000/api/items/idp_agent_a3f9/2 `
  -H "Content-Type: application/json" `
  -d "{\"description\":\"Updated draft description.\"}"

curl.exe "http://localhost:3000/api/item-events"

curl.exe -X PATCH http://localhost:3000/api/item-events/<event_id>

curl.exe http://localhost:3000/api/catalog/agents
curl.exe http://localhost:3000/api/catalog/connectors
curl.exe http://localhost:3000/api/catalog/provider-models
```

## Feature Matrix

| Feature | Status | Endpoint/File |
|---|---|---|
| Registry APIs | Complete | `/api/registries` |
| Item APIs | Complete | `/api/items` |
| Create from version | Complete | `POST /api/items/:id/:version` |
| Publish simulation | Complete | `POST /api/items/:id/:version/publish` |
| YAML validation | Complete | `config/*.yml` |
| Item events | Complete | `/api/item-events` |
| Catalog APIs | Complete | `/api/catalog/*` |
| Swagger UI | Complete | `/api-docs` |
| OpenAPI document | Complete | `/openapi.json` |
| SSE stream | Out of scope | `/api/item-events/stream` |

## Traceability Matrix

| Requirement | Implementation | Test/Validation |
|---|---|---|
| Create `registries` table | `migrations/001_init.sql` | `npm run db:migrate` |
| Create `items` table | `migrations/001_init.sql` | `npm run db:migrate` |
| Create `item_events` table | `migrations/001_init.sql` | `npm run db:migrate` |
| Seed dummy data | `seeds/seed.sql` | `npm run db:seed` |
| Validate config from YAML | `src/services/validation.service.ts` | `tests/validation.test.ts` |
| Create item with generated ID | `src/services/items.service.ts` | `tests/items.service.test.ts` |
| Create from PUBLISHED version | `src/services/items.service.ts` | `tests/items.service.test.ts` |
| Simulate publish | `src/services/publish.service.ts` | `tests/publish.service.test.ts` |
| Create publish event | `src/services/publish.service.ts` | `tests/publish.service.test.ts` |
| Catalog endpoints return YAML | `src/controllers/catalog.controller.ts` | `tests/app.test.ts` |
| Swagger UI available | `src/routes/docs.routes.ts` | `tests/app.test.ts` |
| OpenAPI JSON available | `src/config/openapi.ts` | `tests/app.test.ts` |

## Known Limitations

- Publish is simulated only.
- No authentication or authorization beyond request `user_id`.
- No SSE stream endpoint.
- Full PostgreSQL integration tests are manual in this version.
