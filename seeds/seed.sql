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
    'reg_insurance',
    'Insurance Workflows',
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
    'idp_agent_a3f9',
    1,
    'IDP Agent',
    'Extracts structured fields from documents using OCR and an LLM.',
    'agent',
    'idp_agent',
    'reg_default',
    1,
    'PUBLISHED',
    '{
        "schema_ids": ["insurance_claim_schema"],
        "model_id": "claude-haiku-4-5"
    }'::jsonb,
    '[]'::jsonb,
    'arn:aws:bedrock-agentcore:demo:idp-agent',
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
    'rule_validator_b2c3',
    1,
    'Rule Validator',
    'Validates extracted data against business rules.',
    'agent',
    'rule_validator',
    'reg_default',
    1,
    'PUBLISHED',
    '{
        "model_id": "claude-sonnet-4-6",
        "rule_set_ids": ["claim_rules_v1"]
    }'::jsonb,
    '[]'::jsonb,
    'arn:aws:bedrock-agentcore:demo:rule-validator',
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
    'claims_workflow_x9z1',
    1,
    'Claims Intake Workflow',
    'Demo workflow that extracts and validates insurance claim data.',
    'workflow',
    'workflow',
    'reg_insurance',
    1,
    'DRAFT',
    '{
        "nodes": [
            {
                "id": "extract",
                "item_id": "idp_agent_a3f9",
                "item_version": 1
            },
            {
                "id": "validate",
                "item_id": "rule_validator_b2c3",
                "item_version": 1
            }
        ],
        "edges": [
            {
                "from": "extract",
                "to": "validate"
            }
        ]
    }'::jsonb,
    '[
        {
            "id": "idp_agent_a3f9",
            "version": 1
        },
        {
            "id": "rule_validator_b2c3",
            "version": 1
        }
    ]'::jsonb,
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
    'idp_agent_a3f9',
    1,
    'beta_user',
    'publish_succeeded',
    'IDP Agent published successfully.',
    false
),
(
    'rule_validator_b2c3',
    1,
    'beta_user',
    'publish_succeeded',
    'Rule Validator published successfully.',
    false
);
