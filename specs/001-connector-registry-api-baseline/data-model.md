# Data Model: Connector Registry API Baseline

## Storage Model

The app uses PostgreSQL with raw SQL migrations.

Connectors are stored as rows in `items` where `type = 'connector'`.

There is no dedicated `connectors` table.

## Required Tables

### registries

Stores registry records used to group connector items.

- `id` is the primary key.
- `status` is `ACTIVE` or `DELETED`.
- Registry deletion is a soft delete.

### items

Stores connector versions.

- Composite primary key is `(id, version)`.
- Connector rows have `type = 'connector'`.
- `registry_id` is required but remains a soft reference.
- `dependencies` remains JSONB in the schema, but connector APIs enforce `[]`.
- `runtime_ref` remains `NULL` for connector publish.
- Allowed statuses are `DRAFT`, `PUBLISHING`, `PUBLISHED`, `ERROR`, and `DELETED`.

### item_events

Stores connector publish outcome events.

- `item_events(item_id, item_version)` references `items(id, version)`.
- Allowed `event_type` values are `publish_succeeded` and `publish_failed`.
- `read` is the exact read-state column.

## Forbidden Tables

- `connectors`
- `registry_items`
- `workflow_definitions`
- `agent_catalog`
- `catalog_items`
