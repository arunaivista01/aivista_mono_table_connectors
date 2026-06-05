# Code Walkthrough

## Entry Point

`app/main.py` builds the FastAPI app, installs normalized error handlers, configures Swagger/OpenAPI paths, loads the connector catalog, and wires repositories into services.

## Configuration

`app/config/settings.py` reads `.env` and environment variables. `DATABASE_URL` wins over discrete `DB_*` values. `API_DOCS_PATH` and `OPENAPI_JSON_PATH` control docs exposure. `PUBLIC_BASE_URL` is included in OpenAPI metadata after a same-origin server entry used by Swagger "Try it out".

## Database

`migrations/001_init.sql` is raw SQL. `app/db/schema.py` applies it when `AUTO_MIGRATE=true`. The app creates exactly `registries`, `items`, and `item_events`.

## Catalog And Validation

`app/services/catalog_service.py` loads `config/connector.yml`. `app/services/validation_service.py` exports `validate_schema(config, schema)` and validates connector config with JSON Schema 2020-12.

## Connector Flow

`app/routes/connectors.py` keeps HTTP handlers thin. `app/services/connectors_service.py` enforces:

- active `registry_id`
- `type = connector`
- caller cannot provide `sub_type_version`
- catalog-backed config validation
- dependencies must be `[]`
- version lifecycle rules
- publish simulation and item event creation

## Events

`app/services/item_events_service.py` lists unread publish outcome events by default and marks events read with `PATCH /api/item-events/{id}`.
