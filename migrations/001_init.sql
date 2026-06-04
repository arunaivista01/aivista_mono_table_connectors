CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS registries (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    author TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'DELETED'))
);

CREATE TABLE IF NOT EXISTS items (
    -- identity
    id TEXT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    PRIMARY KEY (id, version),

    -- display
    name TEXT NOT NULL,
    description TEXT,

    -- type and catalog reference
    type TEXT NOT NULL
        CHECK (type IN ('workflow', 'agent', 'connector')),
    sub_type TEXT NOT NULL,
    registry_id TEXT NOT NULL,
    sub_type_version INT NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHING', 'PUBLISHED', 'ERROR', 'DELETED')),

    -- content
    config JSONB NOT NULL DEFAULT '{}',
    dependencies JSONB NOT NULL DEFAULT '[]',

    -- deployment
    runtime_ref TEXT,
    status_detail TEXT,

    -- audit
    author TEXT NOT NULL,
    published_by TEXT,
    published_at TIMESTAMPTZ,

    -- timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_items_id
    ON items (id);

CREATE INDEX IF NOT EXISTS idx_items_type
    ON items (type);

CREATE INDEX IF NOT EXISTS idx_items_sub_type
    ON items (sub_type);

CREATE INDEX IF NOT EXISTS idx_items_registry_id
    ON items (registry_id);

CREATE INDEX IF NOT EXISTS idx_items_dependencies
    ON items USING GIN (dependencies);

CREATE TABLE IF NOT EXISTS item_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id TEXT NOT NULL,
    item_version INT NOT NULL,
    FOREIGN KEY (item_id, item_version)
        REFERENCES items(id, version)
        ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL
        CHECK (type IN ('publish_failed', 'publish_succeeded')),
    message TEXT NOT NULL,
    read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_item_events_user_unread
    ON item_events (user_id, read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_item_events_item
    ON item_events (item_id, item_version);
