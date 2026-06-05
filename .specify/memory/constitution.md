# Connector Registry API Constitution

## Project Scope

This repository implements a connector-only backend API.

The public item API surface is `/api/connectors`.

Connectors are persisted as rows in the PostgreSQL `items` table where `type = 'connector'`.

There must be no `connectors` table.

Agents, workflows, provider-model APIs, and generic public `/api/items` APIs are out of active scope.

## Required Tables

The only app tables are:

- `registries`
- `items`
- `item_events`

Forbidden tables:

- `connectors`
- `registry_items`
- `workflow_definitions`
- `agent_catalog`
- `catalog_items`

## Database Rules

Use PostgreSQL and raw SQL migrations. Database connections must be configurable through environment variables. Startup schema setup must be idempotent when enabled.

`items.registry_id` is a soft reference. `items.dependencies` remains JSONB, but connector APIs must enforce `dependencies = []`. Connector publish must leave `runtime_ref = NULL`.

## YAML Rules

The active default catalog file is `config/connector.yml`. Connector config validation must use `validate_schema(config, schema)`.

## API Rules

All connector APIs require `registry_id`. Removed routes must stay removed:

- `GET /`
- `GET /api/catalog/agents`
- `GET /api/catalog/provider-models`
- generic public `/api/items`

## Quality Gates

Every code change must run:

- `ruff check .`
- `pytest`

Container-impacting changes should also verify Podman start, `/health`, `/api-docs`, `/openapi.json`, and `/api/catalog/connectors`.
