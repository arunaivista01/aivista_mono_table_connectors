# Tasks: Connector Registry API Baseline

## Phase 1 - Spec Kit Scaffold

- [ ] Verify Spec Kit scaffold exists.
- [ ] Verify constitution exists.
- [ ] Verify baseline spec directory exists.

## Phase 2 - Baseline Contract

- [ ] Confirm active endpoint list in spec.md.
- [ ] Confirm removed endpoint list in spec.md.
- [ ] Confirm connector-only API rules.
- [ ] Confirm data model rules.
- [ ] Confirm YAML validation rules.
- [ ] Confirm Podman run expectations.
- [ ] Confirm environment-backed runtime configuration rules.
- [ ] Confirm automatic idempotent schema setup rules.

## Phase 3 - Cross-Check Existing App

- [ ] Inspect src/config/openapi.ts for connector-only endpoints.
- [ ] Inspect src/config/env.ts for database, SSL, catalog, docs, provider, and default actor settings.
- [ ] Inspect src/db/schema.ts and migrations/001_init.sql for idempotent startup table creation.
- [ ] Inspect src/app.ts for mounted routes.
- [ ] Inspect config/connector.yml.
- [ ] Inspect migrations/001_init.sql.
- [ ] Inspect tests for removed-route checks.
- [ ] Inspect docs for stale public agent/workflow/provider references.

## Phase 4 - Quality Gates

- [ ] Run npm run build.
- [ ] Run npm test.
- [ ] Run Podman stack if container files changed.
- [ ] Check /health.
- [ ] Check /api-docs.
- [ ] Check /openapi.json.
- [ ] Check /api/catalog/connectors.
- [ ] Check automatic schema creation against PostgreSQL when database setup changes.

## Phase 5 - Documentation Alignment

- [ ] Update Readme.md with Spec Kit baseline location.
- [ ] Update runbook.md with Spec-Driven Development workflow.
- [ ] Update specs.md with Spec Kit governance.
- [ ] Update Agents.md with spec-first instructions.
- [ ] Update KT/Handoff.md with Spec Kit baseline batch.
- [ ] Update prerequisites and configuration notes when runtime settings change.

## Phase 6 - Completion

- [ ] Commit Spec Kit scaffold and baseline specs.
- [ ] Record final status in KT/Handoff.md.
