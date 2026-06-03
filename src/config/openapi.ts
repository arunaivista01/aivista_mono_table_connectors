export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Mono Table App API",
    version: "1.0.0",
    description:
      "REST API for the mono-table registry model. Workflow, agent, and connector versions are stored in the single items table."
  },
  servers: [
    {
      url: "http://localhost:3000",
      description: "Local development server"
    }
  ],
  tags: [
    { name: "Health" },
    { name: "Catalog" },
    { name: "Registries" },
    { name: "Items" },
    { name: "Item Events" }
  ],
  paths: {
    "/": {
      get: {
        tags: ["Health"],
        summary: "API landing response",
        responses: {
          "200": {
            description: "Service links",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RootResponse" }
              }
            }
          }
        }
      }
    },
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: {
          "200": {
            description: "Service is healthy",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthResponse" }
              }
            }
          }
        }
      }
    },
    "/api/catalog/agents": {
      get: {
        tags: ["Catalog"],
        summary: "Return parsed catalog.yml",
        responses: { "200": { $ref: "#/components/responses/DataObject" } }
      }
    },
    "/api/catalog/connectors": {
      get: {
        tags: ["Catalog"],
        summary: "Return parsed connector.yml",
        responses: { "200": { $ref: "#/components/responses/DataObject" } }
      }
    },
    "/api/catalog/provider-models": {
      get: {
        tags: ["Catalog"],
        summary: "Return provider model mappings",
        parameters: [
          {
            name: "provider",
            in: "query",
            required: false,
            schema: { type: "string", example: "aws_bedrock" }
          }
        ],
        responses: {
          "200": { $ref: "#/components/responses/DataObject" },
          "404": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/registries": {
      post: {
        tags: ["Registries"],
        summary: "Create registry",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateRegistryRequest" }
            }
          }
        },
        responses: {
          "201": { $ref: "#/components/responses/RegistryData" },
          "400": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" }
        }
      },
      get: {
        tags: ["Registries"],
        summary: "List active registries",
        parameters: [
          { name: "include_deleted", in: "query", required: false, schema: { type: "boolean", example: false } }
        ],
        responses: {
          "200": { $ref: "#/components/responses/RegistryListData" },
          "400": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/registries/{id}": {
      get: {
        tags: ["Registries"],
        summary: "Get registry by id",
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
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/items": {
      post: {
        tags: ["Items"],
        summary: "Create item",
        description: "Generates item id server-side and creates version 1 as DRAFT.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateItemRequest" }
            }
          }
        },
        responses: {
          "201": { $ref: "#/components/responses/ItemData" },
          "400": { $ref: "#/components/responses/Error" }
        }
      },
      get: {
        tags: ["Items"],
        summary: "List items",
        parameters: [
          { name: "registry_id", in: "query", schema: { type: "string", example: "reg_default" } },
          { name: "type", in: "query", schema: { type: "string", enum: ["workflow", "agent", "connector"] } },
          { name: "sub_type", in: "query", schema: { type: "string", example: "idp_agent" } },
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["DRAFT", "PUBLISHING", "PUBLISHED", "ERROR", "DELETED"] }
          }
        ],
        responses: { "200": { $ref: "#/components/responses/ItemListData" } }
      }
    },
    "/api/items/{id}/{version}": {
      get: {
        tags: ["Items"],
        summary: "Get one item version",
        parameters: [{ $ref: "#/components/parameters/ItemId" }, { $ref: "#/components/parameters/ItemVersion" }],
        responses: {
          "200": { $ref: "#/components/responses/ItemData" },
          "404": { $ref: "#/components/responses/Error" }
        }
      },
      patch: {
        tags: ["Items"],
        summary: "Update draft or error item",
        parameters: [{ $ref: "#/components/parameters/ItemId" }, { $ref: "#/components/parameters/ItemVersion" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateItemRequest" }
            }
          }
        },
        responses: {
          "200": { $ref: "#/components/responses/ItemData" },
          "400": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" }
        }
      },
      delete: {
        tags: ["Items"],
        summary: "Soft delete draft or error item",
        parameters: [{ $ref: "#/components/parameters/ItemId" }, { $ref: "#/components/parameters/ItemVersion" }],
        responses: {
          "200": { $ref: "#/components/responses/ItemData" },
          "409": { $ref: "#/components/responses/Error" }
        }
      },
      post: {
        tags: ["Items"],
        summary: "Create draft from a published version",
        parameters: [{ $ref: "#/components/parameters/ItemId" }, { $ref: "#/components/parameters/ItemVersion" }],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateFromVersionRequest" }
            }
          }
        },
        responses: {
          "201": { $ref: "#/components/responses/ItemData" },
          "409": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/items/{id}/{version}/publish": {
      post: {
        tags: ["Items"],
        summary: "Simulate item publish",
        parameters: [{ $ref: "#/components/parameters/ItemId" }, { $ref: "#/components/parameters/ItemVersion" }],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PublishRequest" }
            }
          }
        },
        responses: {
          "202": { $ref: "#/components/responses/ItemData" },
          "409": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/item-events": {
      get: {
        tags: ["Item Events"],
        summary: "List item events",
        parameters: [
          { name: "include_read", in: "query", required: false, schema: { type: "boolean", example: false } },
          { name: "user_id", in: "query", required: false, schema: { type: "string", example: "beta_user" } }
        ],
        responses: {
          "200": { $ref: "#/components/responses/ItemEventListData" },
          "400": { $ref: "#/components/responses/Error" }
        }
      }
    },
    "/api/item-events/{id}": {
      patch: {
        tags: ["Item Events"],
        summary: "Mark an item event as read",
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
      ItemId: { name: "id", in: "path", required: true, schema: { type: "string", example: "idp_agent_a3f9" } },
      ItemVersion: { name: "version", in: "path", required: true, schema: { type: "integer", example: 1 } }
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
      ItemData: {
        description: "Item response",
        content: { "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/Item" } } } } }
      },
      ItemListData: {
        description: "Item list response",
        content: {
          "application/json": {
            schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/Item" } } } }
          }
        }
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
      HealthResponse: { type: "object", properties: { status: { type: "string", example: "ok" } } },
      RootResponse: {
        type: "object",
        properties: {
          status: { type: "string", example: "ok" },
          service: { type: "string", example: "mono_table_app" },
          links: { type: "object", additionalProperties: { type: "string" } }
        }
      },
      Registry: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          author: { type: "string" },
          status: { type: "string", enum: ["ACTIVE", "DELETED"] }
        }
      },
      Item: {
        type: "object",
        properties: {
          id: { type: "string" },
          version: { type: "integer" },
          name: { type: "string" },
          description: { type: "string", nullable: true },
          type: { type: "string", enum: ["workflow", "agent", "connector"] },
          sub_type: { type: "string" },
          registry_id: { type: "string" },
          sub_type_version: { type: "integer" },
          status: { type: "string", enum: ["DRAFT", "PUBLISHING", "PUBLISHED", "ERROR", "DELETED"] },
          config: { type: "object" },
          dependencies: { type: "array", items: { $ref: "#/components/schemas/Dependency" } },
          runtime_ref: { type: "string", nullable: true },
          status_detail: { type: "string", nullable: true },
          author: { type: "string" },
          published_by: { type: "string", nullable: true },
          published_at: { type: "string", format: "date-time", nullable: true },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" }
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
      Dependency: {
        type: "object",
        required: ["id", "version"],
        properties: {
          id: { type: "string", example: "idp_agent_a3f9" },
          version: { type: "integer", example: 1 }
        }
      },
      CreateRegistryRequest: {
        type: "object",
        required: ["id", "name"],
        properties: {
          id: { type: "string", example: "reg_demo" },
          name: { type: "string", example: "Demo Registry" },
          author: { type: "string", example: "beta_user" }
        }
      },
      CreateItemRequest: {
        type: "object",
        required: ["name", "type", "sub_type", "registry_id", "config"],
        properties: {
          name: { type: "string", example: "New IDP Agent" },
          description: { type: "string", example: "Extracts fields from documents." },
          type: { type: "string", enum: ["workflow", "agent", "connector"], example: "agent" },
          sub_type: { type: "string", example: "idp_agent" },
          registry_id: { type: "string", example: "reg_default" },
          author: { type: "string", example: "beta_user" },
          config: {
            type: "object",
            example: { schema_ids: ["insurance_claim_schema"], model_id: "claude-haiku-4-5" }
          },
          dependencies: { type: "array", items: { $ref: "#/components/schemas/Dependency" }, example: [] }
        }
      },
      UpdateItemRequest: {
        type: "object",
        properties: {
          name: { type: "string", example: "Updated IDP Agent" },
          description: { type: "string", nullable: true, example: "Updated draft description." },
          config: { type: "object" },
          dependencies: { type: "array", items: { $ref: "#/components/schemas/Dependency" } }
        }
      },
      CreateFromVersionRequest: {
        type: "object",
        properties: {
          registry_id: { type: "string", example: "reg_insurance" },
          author: { type: "string", example: "beta_user" }
        }
      },
      PublishRequest: {
        type: "object",
        properties: {
          user_id: { type: "string", example: "beta_user" }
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
} as const;
