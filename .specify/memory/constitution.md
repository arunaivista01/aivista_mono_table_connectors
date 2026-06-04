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

Use PostgreSQL.

Use raw SQL migrations.

Database connections must be configurable through environment variables. The app must support `DATABASE_URL` for managed or external PostgreSQL services, including Azure Database for PostgreSQL, and discrete `DB_*` connection fields for local/test environments.

Startup schema setup must be idempotent. When schema setup is enabled, missing app tables must be created automatically and existing tables must be skipped.

Do not use an ORM that changes schema names, columns, data types, constraints, or indexes.

`items.registry_id` is a soft reference.

`items.dependencies` remains in the schema, but connector APIs must enforce `dependencies = []`.

Connector publish must leave `runtime_ref = NULL`.

## YAML Rules

The only active catalog file is:

- `config/connector.yml`

The catalog path must be configurable through environment variables while keeping `config/connector.yml` as the default sample catalog.

Connector config validation must use `validate_schema(config, schema)`.

Do not expose public APIs for:

- `config/catalog.yml`
- `config/provider_model_mappings.yml`

## API Rules

All connector APIs require `registry_id`.

Successful connector mutation responses must include:

- `id`
- `version`
- `registry_id`
- `status`
- `sub_type`
- `sub_type_version`

Removed routes must stay removed:

- `GET /`
- `GET /api/catalog/agents`
- `GET /api/catalog/provider-models`
- generic public `/api/items`

## Event Rules

`item_events` logs connector publish outcomes only.

Allowed event types remain:

- `publish_succeeded`
- `publish_failed`

Do not add event types without updating the database CHECK constraint, tests, OpenAPI, and documentation.

## Quality Gates

Every code change must run:

- `npm run build`
- `npm test`

Configuration and startup changes must also verify idempotent schema setup against PostgreSQL when a database is available.

Container-impacting changes must also verify:

- Podman build/start
- `GET /health`
- `GET /api-docs`
- `GET /openapi.json`
- `GET /api/catalog/connectors`

## Documentation Rules

Every functional change must update:

- `Readme.md`
- `specs.md`
- `runbook.md`
- `Agents.md`
- `KT/Requirements.md`
- `KT/Handoff.md`
- `KT/code-walkthrough.md` when flow or architecture changes

## Spec-Driven Development Rule

Do not implement future behavior directly from ad hoc prompts.

Future changes must follow:

1. Update or create a spec.
2. Clarify requirements.
3. Validate with a checklist.
4. Create or update the plan.
5. Create tasks.
6. Analyze consistency.
7. Implement.
8. Run quality gates.
9. Update handoff docs.
