# Code Walkthrough

## Project Structure

- `src/app.ts`: creates the Express app.
- `src/server.ts`: loads catalog config and starts the HTTP server.
- `src/config/env.ts`: loads environment variables.
- `src/config/openapi.ts`: OpenAPI document for all public APIs.
- `src/db/pool.ts`: creates the PostgreSQL pool.
- `src/db/query.ts`: query and transaction helpers.
- `src/routes`: route definitions only.
- `src/routes/docs.routes.ts`: Swagger UI and OpenAPI JSON endpoints.
- `src/controllers`: request and response handling.
- `src/services`: business logic and validation orchestration.
- `src/repositories`: raw SQL access.
- `src/middleware`: error and not-found middleware.
- `config`: static YAML catalog files.
- `migrations`: raw SQL schema migration.
- `seeds`: raw SQL seed data.
- `tests`: Vitest test files.

## Architecture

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

## Data Model

```mermaid
flowchart LR
  Registries["registries<br/>id PK"] -. "soft registry_id reference" .-> Items["items<br/>PK (id, version)<br/>type/sub_type/status<br/>config JSONB<br/>dependencies JSONB"]
  Items --> Events["item_events<br/>FK item_id,item_version<br/>read boolean"]
  Items -. "dependencies array" .-> Items
```

## Request Flow

1. A request reaches a route in `src/routes`.
2. The route calls a controller.
3. The controller delegates to a service.
4. The service validates input and applies business rules.
5. The service calls repositories for SQL reads/writes.
6. The controller returns `{ data: ... }`.
7. Errors are normalized by `error.middleware.ts`.

## Swagger Flow

- `GET /api-docs` serves the Swagger UI page.
- The UI loads `GET /openapi.json`.
- The OpenAPI document is maintained in `src/config/openapi.ts`.
- Use Swagger UI **Try it out** for health and catalog APIs immediately. Database-backed APIs require PostgreSQL setup first.

## Registry Flow

- `POST /api/registries` validates `id` and `name`.
- Missing `author` defaults to `beta_user`.
- Duplicate IDs return `409 CONFLICT`.
- `GET /api/registries` lists active registries by default.
- `DELETE /api/registries/:id` soft deletes unless active workflow items exist.

Registry and item records do not carry a namespace field in the current contract.

## Item Creation Flow

```mermaid
flowchart TD
  Request["POST /api/items"] --> RejectId["Reject caller-provided id"]
  RejectId --> Registry["Resolve ACTIVE registry"]
  Registry --> Subtype["Resolve subtype version from YAML or workflow rule"]
  Subtype --> Validate["Validate config and dependencies"]
  Validate --> Generate["Generate id from subtype and suffix"]
  Generate --> Insert["Insert DRAFT version 1"]
```

## Create-From-Version Flow

```mermaid
flowchart TD
  Request["POST /api/items/:id/:version"] --> Source["Load source item"]
  Source --> Published{"Source PUBLISHED?"}
  Published -->|no| Reject["409 CONFLICT"]
  Published -->|yes| Version["MAX(version) + 1"]
  Version --> Registry["Resolve target registry"]
  Registry --> Insert["Insert copied DRAFT version"]
```

## Publish Simulation Flow

```mermaid
flowchart TD
  Request["Publish request"] --> Publishing["Set PUBLISHING"]
  Publishing --> Accepted["Return 202"]
  Publishing --> Background["setImmediate background task"]
  Background --> Config["Config schema validation"]
  Config --> Dependencies["Dependency validation"]
  Dependencies --> Result{"Valid?"}
  Result -->|yes| Success["Set PUBLISHED"]
  Result -->|no| Failure["Set ERROR"]
  Success --> SuccessEvent["publish_succeeded event"]
  Failure --> FailureEvent["publish_failed event"]
```

## Validation Flow

- `type = agent`: `sub_type` must exist in `config/catalog.yml`.
- `type = connector`: `sub_type` must exist in `config/connector.yml`.
- `type = workflow`: `sub_type` must be `workflow` and `sub_type_version` must be `1`.
- `config` validates with AJV.
- `dependencies` must be an array with integer versions.
- publish dependencies must exist and be `PUBLISHED`.

## Event Flow

- Publish success inserts `publish_succeeded`.
- Publish failure inserts `publish_failed`.
- `GET /api/item-events` joins events to items and defaults to unread events.
- `PATCH /api/item-events/:id` sets `read = true`.

## Test Flow

- `tests/app.test.ts`: health and catalog endpoints.
- `tests/catalog.test.ts`: YAML loading and required keys.
- `tests/validation.test.ts`: config and dependency validation.
- `tests/items.service.test.ts`: item create/update/delete/version behavior.
- `tests/publish.service.test.ts`: publish success and failure events.
- `tests/itemEvents.service.test.ts`: mark event read.

## Extension Points

- Add PostgreSQL integration tests once a local test database is available.
- Add a production queue for publish jobs.
- Add real provider deployment handlers behind `publish_handler`.
- Add auth middleware before the route layer.
- Add SSE event stream if required later.

## Known Limitations

- Publish is simulated only.
- Provider mapping env placeholders are loaded raw.
- No SSE event stream endpoint.
- No production authentication or authorization.
- No real cloud or connector network calls.
