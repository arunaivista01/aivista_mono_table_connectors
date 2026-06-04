# API Contract: Connector Registry API Baseline

## Public Endpoints

- `GET /health`
- `GET /api-docs`
- `GET /openapi.json`
- `GET /api/catalog/connectors`
- `POST /api/registries`
- `GET /api/registries`
- `GET /api/registries/:id`
- `DELETE /api/registries/:id`
- `POST /api/connectors`
- `GET /api/connectors`
- `GET /api/connectors/:id/:version`
- `GET /api/connectors/:id/versions`
- `PATCH /api/connectors/:id/:version`
- `DELETE /api/connectors/:id/:version`
- `POST /api/connectors/delete`
- `POST /api/connectors/:id/:version`
- `POST /api/connectors/:id/:version/publish`
- `GET /api/item-events`
- `PATCH /api/item-events/:id`

## Removed Endpoints

The following routes must remain unavailable:

- `GET /`
- `GET /api/catalog/agents`
- `GET /api/catalog/provider-models`
- public generic `/api/items` routes

## Connector Request Rules

- `registry_id` is required on all connector APIs.
- Caller-provided `type` may be omitted or must be `connector`.
- Caller-provided `sub_type_version` is rejected.
- `sub_type_version` is resolved from the configured connector catalog.
- `dependencies` must be omitted or `[]`.
- Connector `config` must validate with `validate_schema(config, schema)`.

## Connector Mutation Response

Successful connector mutation responses must include:

```json
{
  "id": "service_bus_conn_x7k2",
  "version": 1,
  "registry_id": "reg_default",
  "status": "DRAFT",
  "sub_type": "service-bus",
  "sub_type_version": 1
}
```

## Publish Contract

- `POST /api/connectors/:id/:version/publish` returns `202`.
- Publish immediately sets status to `PUBLISHING`.
- Publish simulation later sets `PUBLISHED` or `ERROR`.
- Publish success inserts `publish_succeeded` into `item_events`.
- Publish failure inserts `publish_failed` into `item_events`.
- Connector publish leaves `runtime_ref = NULL`.

## OpenAPI Contract

The configured OpenAPI JSON route, defaulting to `GET /openapi.json`, must document active public routes and must not document removed routes.
