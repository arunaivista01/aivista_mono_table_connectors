export type RegistryStatus = "ACTIVE" | "DELETED";
export type ItemType = "workflow" | "agent" | "connector";
export type ItemStatus = "DRAFT" | "PUBLISHING" | "PUBLISHED" | "ERROR" | "DELETED";
export type ItemEventType = "publish_failed" | "publish_succeeded";

export interface Registry {
  id: string;
  name: string;
  author: string;
  status: RegistryStatus;
}

export interface Item {
  id: string;
  version: number;
  name: string;
  description: string | null;
  type: ItemType;
  sub_type: string;
  registry_id: string;
  sub_type_version: number;
  status: ItemStatus;
  config: Record<string, unknown>;
  dependencies: Dependency[];
  runtime_ref: string | null;
  status_detail: string | null;
  author: string;
  published_by: string | null;
  published_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface Dependency {
  id: string;
  version: number;
}

export interface ItemEvent {
  id: string;
  item_id: string;
  item_version: number;
  user_id: string;
  type: ItemEventType;
  message: string;
  read: boolean;
  created_at: Date | string;
}

export interface CatalogEntry {
  version: number;
  name: string;
  description: string;
  category?: "agent" | "tool";
  execution_handler: string;
  publish_handler: Record<string, string | null>;
  config_schema: Record<string, unknown>;
}

export interface ConnectorEntry {
  version: number;
  name: string;
  description: string;
  execution_handler: string;
  publish_handler: Record<string, string | null>;
  config_schema: Record<string, unknown>;
}

export type CatalogMap = Record<string, CatalogEntry>;
export type ConnectorMap = Record<string, ConnectorEntry>;
export type ProviderModelMappings = Record<string, Record<string, string>>;

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
