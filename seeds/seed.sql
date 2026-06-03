INSERT INTO registries (
    id,
    name,
    author,
    status
)
VALUES
(
    'reg_default',
    'Default Registry',
    'beta_user',
    'ACTIVE'
),
(
    'reg_integrations',
    'Integration Connectors',
    'beta_user',
    'ACTIVE'
);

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
    author,
    published_by,
    published_at
)
VALUES (
    'service_bus_conn_x7k2',
    1,
    'Claims Service Bus',
    'Azure Service Bus connector for receiving claim events.',
    'connector',
    'service-bus',
    'reg_default',
    1,
    'PUBLISHED',
    '{
        "namespace": "claims-servicebus.servicebus.windows.net",
        "topic": "claims-inbound",
        "auth": {
            "type": "managed_identity"
        }
    }'::jsonb,
    '[]'::jsonb,
    NULL,
    NULL,
    'beta_user',
    'beta_user',
    now()
);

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
    author,
    published_by,
    published_at
)
VALUES (
    'mcp_connector_m1',
    1,
    'Document MCP Connector',
    'MCP connector for document tools.',
    'connector',
    'mcp',
    'reg_default',
    1,
    'DRAFT',
    '{
        "transport": "http",
        "url": "https://mcp.example.internal/v1",
        "auth": {
            "type": "bearer",
            "secret_ref": "mcp-token-secret"
        }
    }'::jsonb,
    '[]'::jsonb,
    NULL,
    NULL,
    'beta_user',
    NULL,
    NULL
);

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
    author,
    published_by,
    published_at
)
VALUES (
    'custom_connector_c9d1',
    1,
    'Claims API Connector',
    'Custom HTTP connector for a claims service API.',
    'connector',
    'custom',
    'reg_integrations',
    1,
    'DRAFT',
    '{
        "endpoint_url": "https://claims.example.internal",
        "invocation_mode": "http_request",
        "method": "POST",
        "path": "/claims",
        "auth_scheme": "none"
    }'::jsonb,
    '[]'::jsonb,
    NULL,
    NULL,
    'beta_user',
    NULL,
    NULL
);

INSERT INTO item_events (
    item_id,
    item_version,
    user_id,
    type,
    message,
    read
)
VALUES
(
    'service_bus_conn_x7k2',
    1,
    'beta_user',
    'publish_succeeded',
    'Connector published successfully',
    false
);
