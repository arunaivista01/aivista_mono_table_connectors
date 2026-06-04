# Research: Connector Registry API Baseline

## Purpose

This research file records why the baseline is frozen as a connector-only API and identifies the areas most likely to regress during future work.

## Decisions

### Use Spec Kit manually for this existing repository

Decision: Create the minimal Spec Kit scaffold manually.

Rationale: The Spec Kit CLI is installed and Codex integration is available, but `specify init --here --integration codex --script ps` stopped because the current directory is non-empty and requested confirmation before merging generated files.

Consequence: The repository now has the required constitution and baseline spec artifacts. A full generated scaffold can still be merged later with an intentional `--force` run after reviewing overwrite risk.

### Keep mono-table connector persistence

Decision: Connectors remain rows in `items` where `type = 'connector'`.

Rationale: This is the completed app baseline and avoids schema drift.

Consequence: Future work must not add a `connectors` table or legacy mapping tables.

### Keep connector-only public API

Decision: `/api/connectors` remains the public item surface.

Rationale: Generic item, agent, workflow, and provider-model public APIs were intentionally removed.

Consequence: OpenAPI, docs, and tests must keep removed routes absent or returning 404.

### Keep simulated connector publish

Decision: Publish remains simulated and records outcome events.

Rationale: Real provider calls, secret storage, queues, and cloud deployment are out of scope for the baseline.

Consequence: Publish must leave `runtime_ref = NULL` and write only `publish_succeeded` or `publish_failed`.

### Use environment-backed runtime configuration

Decision: Database, SSL, catalog, docs, provider, and default actor values are configured through environment variables.

Rationale: The app must run in local, test, Azure PostgreSQL, and other external database environments without source edits.

Consequence: Future work must add new operational settings to `.env.example`, `src/config/env.ts`, docs, and tests instead of hardcoding them inside services or scripts.

### Apply idempotent schema setup at startup

Decision: Startup can run the configured raw SQL migration before the API listens.

Rationale: New environments should not require manual table creation, while existing tables should be skipped.

Consequence: Migration SQL must keep table and index creation idempotent.

## Verified Baseline Sources

- `src/app.ts` mounts health, docs, catalog, registries, connectors, and item-events routes.
- `src/config/openapi.ts` documents connector-only public paths.
- `config/connector.yml` is the default connector catalog file.
- `src/config/env.ts` centralizes runtime configuration.
- `src/db/schema.ts` applies the configured idempotent schema migration.
- `migrations/001_init.sql` creates missing `registries`, `items`, and `item_events` tables.
- `tests/app.test.ts` checks removed catalog and generic item routes.

## Risk Register

- Reintroducing public generic `/api/items` routes.
- Reintroducing public agent or provider-model catalog routes.
- Creating a dedicated `connectors` table.
- Accepting caller-provided `sub_type_version`.
- Allowing connector dependencies other than `[]`.
- Writing stale OpenAPI entries for removed endpoints.
- Reintroducing hardcoded database, catalog, docs, provider, or default actor values.
- Breaking automatic schema setup for new databases.
- Updating code without refreshing `Readme.md`, `specs.md`, `runbook.md`, `Agents.md`, and KT docs.
