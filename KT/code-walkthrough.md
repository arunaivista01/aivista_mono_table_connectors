# Code Walkthrough

## Project Structure

- `src/app.ts`: creates the Express app and mounts the public routes.
- `src/server.ts`: loads catalog config, optionally creates missing tables, and starts the HTTP server.
- `src/config/env.ts`: loads environment variables for database, SSL, catalog, docs, provider, and default actor settings.
- `src/config/openapi.ts`: connector-only OpenAPI document built from configured public URL and connector catalog state.
- `src/db/pool.ts`: lazily creates the PostgreSQL pool from configured connection settings.
- `src/db/query.ts`: query and transaction helpers.
- `src/db/schema.ts`: applies the idempotent schema migration on startup or through migration scripts.
- `src/routes/connectors.routes.ts`: connector public API routes.
- `src/routes/docs.routes.ts`: Swagger UI and OpenAPI JSON endpoints.
- `src/controllers/connectors.controller.ts`: connector request/response handling.
- `src/services/connectors.service.ts`: connector business rules and publish simulation.
- `src/services/validation.service.ts`: connector validation and exported `validate_schema`.
- `src/repositories/items.repository.ts`: raw SQL access for connector rows in `items`.
- `src/middleware`: error and not-found middleware.
- `config/connector.yml`: default active connector catalog and schemas.
- `migrations`: raw SQL schema migration.
- `seeds`: connector-only SQL seed data.
- `tests`: Vitest test files.

## Architecture

```mermaid
flowchart LR
  Client["Client/API Consumer"] --> Routes["Express Routes"]
  Routes --> Controllers["Controllers"]
  Controllers --> Services["Connector Services"]
  Services --> Repositories["Repositories"]
  Repositories --> PostgreSQL["PostgreSQL"]
  Services --> ConnectorCatalog["Connector Catalog Loader"]
  ConnectorCatalog --> ConnectorYml["Configured connector catalog"]
```

## Data Model

```mermaid
flowchart LR
  Registries["registries<br/>id PK"] -. "soft registry_id reference" .-> Items["items<br/>PK (id, version)<br/>type = connector<br/>sub_type/status<br/>config JSONB<br/>dependencies JSONB"]
  Items --> Events["item_events<br/>FK item_id,item_version<br/>read boolean"]
```

There is no `connectors` table. Connector records are versioned rows in `items`.

## Public Request Flow

1. A request reaches a route in `src/routes`.
2. The route calls a controller.
3. The controller delegates to a service.
4. The service validates `registry_id`, connector subtype, config, and dependency rules.
5. The service calls repositories for SQL reads/writes.
6. The controller returns `{ data: ... }`.
7. Errors are normalized by `error.middleware.ts`.

## Swagger Flow

- `GET /api-docs` serves the Swagger UI page.
- The UI loads the configured OpenAPI JSON path.
- The OpenAPI document is maintained in `src/config/openapi.ts` and uses `PUBLIC_BASE_URL`.
- Swagger intentionally documents connector APIs, registry APIs, connector catalog, item events, and health only.

## Registry Flow

- `POST /api/registries` validates `id` and `name`.
- Missing `author` defaults to `DEFAULT_ACTOR`.
- Duplicate IDs return `409 CONFLICT`.
- `GET /api/registries` lists active registries by default.
- `DELETE /api/registries/:id` soft deletes unless active connector items exist.

Registry and item records do not carry a namespace field in the current contract.

## Connector Creation Flow

```mermaid
flowchart TD
  Request["POST /api/connectors"] --> Registry["Resolve ACTIVE registry_id"]
  Registry --> Type["Require type omitted or connector"]
  Type --> Version["Reject caller sub_type_version"]
  Version --> Subtype["Resolve subtype version from connector catalog"]
  Subtype --> Dependencies["Require dependencies omitted or empty array"]
  Dependencies --> Validate["Validate config with validate_schema"]
  Validate --> Generate["Generate id from subtype and suffix if missing"]
  Generate --> Insert["Insert DRAFT version 1"]
```

If an existing `id` is supplied, the service loads the latest connector version. Latest `DRAFT` or `ERROR` is updated in place, latest `PUBLISHED` creates the next `DRAFT` version, and latest `PUBLISHING` or `DELETED` is rejected.

## Connector Version Flow

```mermaid
flowchart TD
  Request["POST /api/connectors/:id/:version"] --> Source["Load source connector"]
  Source --> Registry["Check registry_id"]
  Registry --> Published{"Source PUBLISHED?"}
  Published -->|no| Reject["409 CONFLICT"]
  Published -->|yes| Version["MAX(version) + 1"]
  Version --> Insert["Insert copied DRAFT version"]
```

## Connector Publish Flow

```mermaid
flowchart TD
  Request["POST /api/connectors/:id/:version/publish"] --> Registry["Check registry_id"]
  Registry --> Draft{"DRAFT or ERROR?"}
  Draft -->|no| Reject["409 CONFLICT"]
  Draft -->|yes| Publishing["Set PUBLISHING"]
  Publishing --> Accepted["Return 202"]
  Publishing --> Background["Background simulation"]
  Background --> Validate["Validate connector config"]
  Validate --> Result{"Valid?"}
  Result -->|yes| Success["Set PUBLISHED, runtime_ref NULL"]
  Result -->|no| Failure["Set ERROR"]
  Success --> SuccessEvent["publish_succeeded event"]
  Failure --> FailureEvent["publish_failed event"]
```

## Validation Flow

- `registry_id` must reference an active registry.
- `type` may be omitted or must be `connector`.
- `sub_type` must exist in the configured connector catalog.
- Caller-provided `sub_type_version` is rejected.
- `config` validates with exported `validate_schema(config, schema)`.
- `dependencies` must be omitted or `[]`.

## Event Flow

- Connector publish success inserts `publish_succeeded`.
- Connector publish failure inserts `publish_failed`.
- `GET /api/item-events` joins events to items and defaults to unread events.
- `PATCH /api/item-events/:id` sets `read = true`.

## Removed Public Routes

- `GET /` intentionally returns 404.
- `GET /api/catalog/agents` intentionally returns 404.
- `GET /api/catalog/provider-models` intentionally returns 404.
- Generic `/api/items` routes are not mounted.

## Test Flow

- `tests/app.test.ts`: health, Swagger/OpenAPI, and removed-route behavior.
- `tests/catalog.test.ts`: connector YAML loading and required connector keys.
- `tests/validation.test.ts`: connector config validation, `validate_schema`, and dependency rules.
- `tests/connectors.service.test.ts`: connector create/update/delete/version/publish behavior.
- `tests/itemEvents.service.test.ts`: mark event read.

## Extension Points

- Add PostgreSQL integration tests once a local test database is available.
- Add deployment-specific secret management for environment variables when needed.
- Add a production queue for publish jobs.
- Add real connector/provider calls behind connector publish handling.
- Add auth middleware before the route layer.
- Add SSE event stream if required later.

## Known Limitations

- Publish is simulated only.
- No real connector network calls.
- No SSE event stream endpoint.
- No production authentication or authorization.
- No public workflow, agent, provider-model, or generic item API.
