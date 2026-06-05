# Research: Connector Registry API Baseline

## FastAPI

FastAPI provides native OpenAPI generation, configurable Swagger UI paths, and background task support for the publish simulation.

## PostgreSQL Access

`asyncpg` keeps persistence lightweight without ORM-generated schema. Raw SQL migrations preserve exact table and index names.

## Validation

`jsonschema` Draft 2020-12 supports `if`, `then`, and `unevaluatedProperties`, which are used by the connector YAML schemas.

## Testing

Service tests use in-memory fakes to avoid requiring PostgreSQL. App tests verify routing, OpenAPI, removed routes, and catalog exposure with FastAPI `TestClient`.
