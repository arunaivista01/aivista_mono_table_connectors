# Requirements

## App Scope

Build a functional backend app in `C:\Users\258746\Desktop\mono_table_app` using Node.js, TypeScript, Express.js, PostgreSQL, raw SQL migrations, `pg`, AJV, `js-yaml`, and `dotenv`.

The app implements the new mono-table / single `items` table model. It must not create or use old tables such as `registry_items`, `workflow_definitions`, `agent_catalog`, or `catalog_items`.

## Business Requirement Summary

The system stores all workflow, agent, and connector versions in one versioned `items` table. Registries remain a UI grouping surface. Catalog and connector subtype definitions are static YAML files loaded at server startup and used for config validation.

The current requirement removes the namespace field from the database schema, API contract, tests, Swagger UI, and documentation.

## Exact Table Requirements

Required PostgreSQL tables:

- `registries`
- `items`
- `item_events`

Required constraints:

- `registries.id` primary key
- `items` composite primary key `(id, version)`
- `item_events(item_id, item_version)` foreign key to `items(id, version)` with `ON DELETE CASCADE`
- documented `CHECK` constraints for registry, item, and event statuses

Required indexes:

- `idx_items_id`
- `idx_items_type`
- `idx_items_sub_type`
- `idx_items_registry_id`
- `idx_items_dependencies`
- `idx_item_events_user_unread`
- `idx_item_events_item`

Forbidden tables:

- `registry_items`
- `workflow_definitions`
- `agent_catalog`
- `catalog_items`

## Exact YAML File Requirements

Required files:

- `config/catalog.yml`
- `config/connector.yml`
- `config/provider_model_mappings.yml`

Forbidden file names:

- `config/catalog.yaml`
- `config/connector.yaml`
- `config/provider_model_mappings.yaml`

## Functional Requirements

- Health endpoint returns `{ "status": "ok" }`.
- Registry APIs create, list, get, and soft delete registries.
- Item APIs create, list, get, update, soft delete, create from version, and publish items.
- Item IDs are generated server-side from `sub_type + "_" + random suffix`.
- New items always start at `version = 1` and `status = DRAFT`.
- Create-from-version only works from `PUBLISHED` source items.
- Publish sets `PUBLISHING`, returns `202`, then asynchronously simulates publish success or failure.
- Publish success/failure writes `item_events`.
- Catalog APIs return parsed YAML.
- Swagger UI exposes all public API routes.
- OpenAPI JSON is available for tooling.

## Non-Functional Requirements

- Use PostgreSQL, not SQLite.
- Use raw SQL migrations, not an ORM.
- Keep table names, column names, data types, constraints, and index names exact.
- Keep layers clean: routes, controllers, services, repositories, middleware, and types.
- Do not put real secrets in source files.

## Validation Requirements

- Registry creation requires `id` and `name`.
- All item create operations require an `ACTIVE` registry.
- Agent subtypes must exist in `config/catalog.yml`.
- Connector subtypes must exist in `config/connector.yml`.
- Workflow subtype must be exactly `workflow`.
- Item `config` must validate against the correct schema.
- `dependencies` must be an array of `{ id, version }`.
- Publish-time dependencies must exist and be `PUBLISHED`.

## API Requirements

- `GET /`
- `GET /health`
- `GET /api-docs`
- `GET /openapi.json`
- `GET /api/catalog/agents`
- `GET /api/catalog/connectors`
- `GET /api/catalog/provider-models`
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

## Out Of Scope Items

- real cloud deployment calls
- real connector calls
- real secret store integration
- frontend workflow builder
- authentication/authorization beyond simple `user_id`
- dynamic connector YAML uploads
- production-grade queue infrastructure
- SSE stream endpoint

## Acceptance Criteria

- Project exists under `C:\Users\258746\Desktop\mono_table_app`.
- Raw migration creates exactly the three documented tables.
- Seed data matches the mono-table model.
- YAML files exist with `.yml` names.
- YAML files load at startup.
- APIs are implemented under the requested paths.
- Item config validation uses YAML schemas or the workflow schema.
- Dependency publish checks enforce existence and published status.
- Publish simulation creates success/failure events.
- Documentation files exist with setup, runbook, diagrams, and traceability.
- Swagger UI is available at `/api-docs`.
