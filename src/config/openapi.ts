import { env } from "./env";
import { catalogService } from "../services/catalog.service";

export const buildOpenApiDocument = () => {
  const connectorSubTypes = Object.keys(catalogService.getConnectors());
  const connectorSubTypeExample = connectorSubTypes[0] ?? "connector";

  return {
  openapi: "3.0.3",
  info: {
    title: "Connector Registry API",
    version: "1.0.0",
    description:
      "Connector-only API. Public connector routes are thin aliases over items rows where type is connector. No connectors table exists."
  },
  servers: [{ url: env.publicBaseUrl, description: env.openApiServerDescription }],
  tags: [
    { name: "Health" },
    { name: "Catalog" },
    { name: "Registries" },
    { name: "Connectors" },
    { name: "Item Events" }
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: { "200": { description: "Service is healthy" } }
      }
    },
    "/api/catalog/connectors": {
      get: {
        tags: ["Catalog"],
        summary: "Return parsed connector catalog configuration",
        responses: { "200": { $ref: "#/components/responses/DataObject" } }
      }
    },
    "/api/registries": {
      post: {
        tags: ["Registries"],
        summary: "Create registry",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/CreateRegistryRequest" } } }
        },
        responses: {
          "201": { $ref: "#/components/responses/RegistryData" },
          "400": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" }
        }
      },
      get: {
        tags: ["Registries"],
        summary: "List registries",
        parameters: [
          { name: "include_deleted", in: "query", required: false, schema: { type: "boolean", example: false } }
        ],
        responses: { "200": { $ref: "#/components/responses/RegistryListData" } }
      }
    },
    "/api/registries/{id}": {
      get: {
        tags: ["Registries"],
        summary: "Get registry",
        parameters: [{ $ref: "#/components/parameters/RegistryId" }],
        responses: {
          "200": { $ref: "#/components/responses/RegistryData" },
          "404": { $ref: "#/components/responses/Error" }
        }
      },
      delete: {
        tags: ["Registries"],
        summary: "Soft delete registry",
        parameters: [{ $ref: "#/components/parameters/RegistryId" }],
        responses: {
          "200": { $ref: "#/components/responses/RegistryData" },
          "409": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/connectors": {
      post: {
        tags: ["Connectors"],
        summary: "Create or update connector",
        description:
          "Without id, creates a new connector version 1. With id, updates latest DRAFT/ERROR or creates a new DRAFT version from latest PUBLISHED. registry_id is required. dependencies must be []. sub_type_version is read from the configured connector catalog.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/CreateConnectorRequest" } } }
        },
        responses: {
          "200": { $ref: "#/components/responses/ConnectorMutation" },
          "201": { $ref: "#/components/responses/ConnectorMutation" },
          "400": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" }
        }
      },
      get: {
        tags: ["Connectors"],
        summary: "List connectors",
        description:
          "registry_id is required. Supports status comma lists, top-level config_key JSONB search, status_detail contains search, and optional id.",
        parameters: [
          { name: "registry_id", in: "query", required: true, schema: { type: "string", example: "reg_default" } },
          { name: "id", in: "query", required: false, schema: { type: "string", example: "service_bus_a3f9" } },
          {
            name: "status",
            in: "query",
            required: false,
            schema: { type: "string", example: "DRAFT,PUBLISHED" }
          },
          { name: "config_key", in: "query", required: false, schema: { type: "string", example: "namespace" } },
          {
            name: "status_detail",
            in: "query",
            required: false,
            schema: { type: "string", example: "connection" }
          }
        ],
        responses: {
          "200": { $ref: "#/components/responses/ConnectorListData" },
          "400": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/connectors/{id}/versions": {
      get: {
        tags: ["Connectors"],
        summary: "List connector versions",
        parameters: [
          { $ref: "#/components/parameters/ConnectorId" },
          { name: "registry_id", in: "query", required: true, schema: { type: "string", example: "reg_default" } }
        ],
        responses: {
          "200": { $ref: "#/components/responses/ConnectorListData" },
          "400": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/connectors/delete": {
      post: {
        tags: ["Connectors"],
        summary: "Soft delete connector by body",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/DeleteConnectorRequest" } } }
        },
        responses: {
          "200": { $ref: "#/components/responses/DeleteConnector" },
          "409": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/connectors/{id}/{version}": {
      get: {
        tags: ["Connectors"],
        summary: "Get connector by id/version/registry_id",
        parameters: [
          { $ref: "#/components/parameters/ConnectorId" },
          { $ref: "#/components/parameters/ConnectorVersion" },
          { name: "registry_id", in: "query", required: true, schema: { type: "string", example: "reg_default" } }
        ],
        responses: {
          "200": { $ref: "#/components/responses/ConnectorData" },
          "404": { $ref: "#/components/responses/Error" }
        }
      },
      patch: {
        tags: ["Connectors"],
        summary: "Update DRAFT or ERROR connector",
        description: "Merges config fields into existing config, validates with validate_schema, and keeps dependencies [].",
        parameters: [{ $ref: "#/components/parameters/ConnectorId" }, { $ref: "#/components/parameters/ConnectorVersion" }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateConnectorRequest" } } }
        },
        responses: {
          "200": { $ref: "#/components/responses/ConnectorMutation" },
          "400": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" }
        }
      },
      delete: {
        tags: ["Connectors"],
        summary: "Soft delete connector",
        parameters: [
          { $ref: "#/components/parameters/ConnectorId" },
          { $ref: "#/components/parameters/ConnectorVersion" },
          { name: "registry_id", in: "query", required: true, schema: { type: "string", example: "reg_default" } }
        ],
        responses: {
          "200": { $ref: "#/components/responses/DeleteConnector" },
          "409": { $ref: "#/components/responses/Error" }
        }
      },
      post: {
        tags: ["Connectors"],
        summary: "Create DRAFT connector version from PUBLISHED version",
        parameters: [{ $ref: "#/components/parameters/ConnectorId" }, { $ref: "#/components/parameters/ConnectorVersion" }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/CreateConnectorVersionRequest" } } }
        },
        responses: {
          "201": { $ref: "#/components/responses/ConnectorMutation" },
          "409": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/connectors/{id}/{version}/publish": {
      post: {
        tags: ["Connectors"],
        summary: "Simulate connector publish",
        description:
          "Requires registry_id. Immediately returns PUBLISHING, then simulates validation. runtime_ref remains null for connectors. publish_succeeded or publish_failed is written to item_events.",
        parameters: [{ $ref: "#/components/parameters/ConnectorId" }, { $ref: "#/components/parameters/ConnectorVersion" }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/PublishConnectorRequest" } } }
        },
        responses: {
          "202": { $ref: "#/components/responses/ConnectorMutation" },
          "409": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/item-events": {
      get: {
        tags: ["Item Events"],
        summary: "List connector publish outcome events",
        parameters: [
          { name: "include_read", in: "query", required: false, schema: { type: "boolean", example: false } },
          { name: "user_id", in: "query", required: false, schema: { type: "string", example: env.defaultActor } }
        ],
        responses: { "200": { $ref: "#/components/responses/ItemEventListData" } }
      }
    },
    "/api/item-events/{id}": {
      patch: {
        tags: ["Item Events"],
        summary: "Mark an event as read",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { $ref: "#/components/responses/ItemEventData" },
          "404": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/openapi.json": {
      get: {
        tags: ["Catalog"],
        summary: "OpenAPI JSON document",
        responses: { "200": { description: "OpenAPI document" } }
      }
    }
  },
  components: {
    parameters: {
      RegistryId: { name: "id", in: "path", required: true, schema: { type: "string", example: "reg_default" } },
      ConnectorId: {
        name: "id",
        in: "path",
        required: true,
        schema: { type: "string", example: "service_bus_a3f9" }
      },
      ConnectorVersion: { name: "version", in: "path", required: true, schema: { type: "integer", example: 1 } }
    },
    responses: {
      DataObject: {
        description: "Data object",
        content: { "application/json": { schema: { type: "object", properties: { data: { type: "object" } } } } }
      },
      RegistryData: {
        description: "Registry response",
        content: { "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/Registry" } } } } }
      },
      RegistryListData: {
        description: "Registry list response",
        content: {
          "application/json": {
            schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/Registry" } } } }
          }
        }
      },
      ConnectorData: {
        description: "Connector response",
        content: { "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/Connector" } } } } }
      },
      ConnectorListData: {
        description: "Connector list response",
        content: {
          "application/json": {
            schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/Connector" } } } }
          }
        }
      },
      ConnectorMutation: {
        description: "Connector mutation response",
        content: { "application/json": { schema: { $ref: "#/components/schemas/ConnectorMutation" } } }
      },
      DeleteConnector: {
        description: "Connector delete response",
        content: { "application/json": { schema: { $ref: "#/components/schemas/DeleteConnectorResponse" } } }
      },
      ItemEventData: {
        description: "Item event response",
        content: {
          "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/ItemEvent" } } } }
        }
      },
      ItemEventListData: {
        description: "Item event list response",
        content: {
          "application/json": {
            schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/ItemEvent" } } } }
          }
        }
      },
      Error: {
        description: "API error",
        content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } }
      }
    },
    schemas: {
      Registry: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          author: { type: "string" },
          status: { type: "string", enum: ["ACTIVE", "DELETED"] }
        }
      },
      Connector: {
        type: "object",
        properties: {
          id: { type: "string" },
          version: { type: "integer" },
          name: { type: "string" },
          description: { type: "string", nullable: true },
          type: { type: "string", enum: ["connector"] },
          sub_type: { type: "string", enum: connectorSubTypes },
          registry_id: { type: "string" },
          sub_type_version: { type: "integer" },
          status: { type: "string", enum: ["DRAFT", "PUBLISHING", "PUBLISHED", "ERROR", "DELETED"] },
          config: { type: "object" },
          dependencies: { type: "array", maxItems: 0 },
          runtime_ref: { type: "string", nullable: true },
          status_detail: { type: "string", nullable: true }
        }
      },
      ConnectorMutation: {
        type: "object",
        required: ["id", "version", "registry_id", "status", "sub_type", "sub_type_version"],
        properties: {
          id: { type: "string" },
          version: { type: "integer" },
          registry_id: { type: "string" },
          status: { type: "string" },
          sub_type: { type: "string" },
          sub_type_version: { type: "integer" }
        }
      },
      DeleteConnectorResponse: {
        allOf: [
          { $ref: "#/components/schemas/ConnectorMutation" },
          { type: "object", properties: { message: { type: "string", example: "Deleted" } } }
        ]
      },
      CreateRegistryRequest: {
        type: "object",
        required: ["id", "name"],
        properties: {
          id: { type: "string", example: "reg_demo" },
          name: { type: "string", example: "Demo Registry" },
          author: { type: "string", example: env.defaultActor }
        }
      },
      CreateConnectorRequest: {
        type: "object",
        required: ["registry_id", "name", "sub_type", "config"],
        properties: {
          id: { type: "string", example: "service_bus_a3f9" },
          registry_id: { type: "string", example: "reg_default" },
          name: { type: "string", example: "Claims Service Bus" },
          description: { type: "string", example: "Azure Service Bus connector." },
          type: { type: "string", enum: ["connector"] },
          sub_type: { type: "string", enum: connectorSubTypes, example: connectorSubTypeExample },
          author: { type: "string", example: env.defaultActor },
          config: {
            type: "object",
            example: {
              namespace: "claims-servicebus.servicebus.windows.net",
              topic: "claims-inbound",
              auth: { type: "managed_identity" }
            }
          },
          dependencies: { type: "array", maxItems: 0, example: [] }
        }
      },
      UpdateConnectorRequest: {
        type: "object",
        required: ["registry_id"],
        properties: {
          registry_id: { type: "string", example: "reg_default" },
          name: { type: "string", example: "Updated Connector" },
          description: { type: "string", nullable: true },
          config: { type: "object", example: { topic: "claims-updated" } },
          dependencies: { type: "array", maxItems: 0, example: [] }
        }
      },
      DeleteConnectorRequest: {
        type: "object",
        required: ["id", "version", "registry_id"],
        properties: {
          id: { type: "string", example: "service_bus_a3f9" },
          version: { type: "integer", example: 1 },
          registry_id: { type: "string", example: "reg_default" }
        }
      },
      CreateConnectorVersionRequest: {
        type: "object",
        required: ["registry_id"],
        properties: {
          registry_id: { type: "string", example: "reg_default" },
          author: { type: "string", example: env.defaultActor }
        }
      },
      PublishConnectorRequest: {
        type: "object",
        required: ["registry_id"],
        properties: {
          registry_id: { type: "string", example: "reg_default" },
          user_id: { type: "string", example: env.defaultActor }
        }
      },
      ItemEvent: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          item_id: { type: "string" },
          item_version: { type: "integer" },
          user_id: { type: "string" },
          type: { type: "string", enum: ["publish_failed", "publish_succeeded"] },
          message: { type: "string" },
          read: { type: "boolean" },
          created_at: { type: "string", format: "date-time" }
        }
      },
      ErrorResponse: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string", example: "VALIDATION_ERROR" },
              message: { type: "string" },
              details: { type: "object" }
            }
          }
        }
      }
    }
  }
  };
};

export const openApiDocument = buildOpenApiDocument();
