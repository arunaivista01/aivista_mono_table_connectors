INSERT INTO registries (id, name, author, status)
VALUES ('reg_default', 'Default Connector Registry', 'system', 'ACTIVE')
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    author = EXCLUDED.author,
    status = 'ACTIVE';

INSERT INTO items (
    id,
    version,
    name,
    description,
    type,
    sub_type,
    registry_id,
    sub_type_version,
    status,
    config,
    dependencies,
    runtime_ref,
    status_detail,
    author
)
VALUES (
    'service_bus_demo',
    1,
    'Demo Service Bus Connector',
    'Connector-only demo seed row stored in items.',
    'connector',
    'service-bus',
    'reg_default',
    1,
    'DRAFT',
    '{"namespace":"demo.servicebus.windows.net","topic":"orders","auth":{"type":"managed_identity"}}'::jsonb,
    '[]'::jsonb,
    NULL,
    NULL,
    'system'
)
ON CONFLICT (id, version) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    type = 'connector',
    sub_type = EXCLUDED.sub_type,
    registry_id = EXCLUDED.registry_id,
    sub_type_version = EXCLUDED.sub_type_version,
    status = EXCLUDED.status,
    config = EXCLUDED.config,
    dependencies = '[]'::jsonb,
    runtime_ref = NULL,
    status_detail = NULL,
    author = EXCLUDED.author,
    updated_at = now();
