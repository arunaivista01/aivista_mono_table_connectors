import { describe, expect, it } from "vitest";
import { ConnectorsService } from "../src/services/connectors.service";
import { ValidationService } from "../src/services/validation.service";
import { Item, ItemStatus, Registry } from "../src/types";

const registry: Registry = {
  id: "reg_default",
  name: "Default Registry",
  author: "beta_user",
  status: "ACTIVE"
};

const otherRegistry: Registry = {
  id: "reg_other",
  name: "Other Registry",
  author: "beta_user",
  status: "ACTIVE"
};

const serviceBusConfig = {
  namespace: "claims.servicebus.windows.net",
  topic: "claims",
  auth: { type: "managed_identity" }
};

const makeConnector = (overrides: Partial<Item> = {}): Item => ({
  id: "service_bus_a3f9",
  version: 1,
  name: "Claims Service Bus",
  description: "Connector",
  type: "connector",
  sub_type: "service-bus",
  registry_id: "reg_default",
  sub_type_version: 1,
  status: "DRAFT",
  config: { ...serviceBusConfig },
  dependencies: [],
  runtime_ref: null,
  status_detail: null,
  author: "beta_user",
  published_by: null,
  published_at: null,
  created_at: new Date(),
  updated_at: new Date(),
  ...overrides
});

const makeService = (initialItems: Item[] = []) => {
  const items = initialItems.map((item) => ({ ...item, config: { ...item.config }, dependencies: [...item.dependencies] }));
  const events: unknown[] = [];

  const repo = {
    create: async (record: Partial<Item>) => {
      const item = {
        ...record,
        created_at: new Date(),
        updated_at: new Date()
      } as Item;
      items.push(item);
      return item;
    },
    listConnectors: async (filters: {
      registry_id: string;
      id?: string;
      statuses?: ItemStatus[];
      config_key?: string;
      status_detail?: string;
    }) =>
      items
        .filter((item) => item.type === "connector")
        .filter((item) => item.registry_id === filters.registry_id)
        .filter((item) => !filters.id || item.id === filters.id)
        .filter((item) => !filters.statuses?.length || filters.statuses.includes(item.status))
        .filter((item) => !filters.config_key || Object.prototype.hasOwnProperty.call(item.config, filters.config_key))
        .filter(
          (item) =>
            !filters.status_detail ||
            (item.status_detail ?? "").toLowerCase().includes(filters.status_detail.toLowerCase())
        )
        .sort((a, b) => a.id.localeCompare(b.id) || a.version - b.version),
    listConnectorVersions: async (id: string, registryId: string) =>
      items
        .filter((item) => item.type === "connector" && item.id === id && item.registry_id === registryId)
        .sort((a, b) => a.version - b.version),
    findConnectorByIdVersion: async (id: string, version: number, registryId: string) =>
      items.find(
        (item) => item.type === "connector" && item.id === id && item.version === version && item.registry_id === registryId
      ) ?? null,
    findLatestConnectorById: async (id: string) =>
      items.filter((item) => item.type === "connector" && item.id === id).sort((a, b) => b.version - a.version)[0] ??
      null,
    findByIdVersion: async (id: string, version: number) =>
      items.find((item) => item.id === id && item.version === version) ?? null,
    getMaxVersion: async (id: string) => Math.max(0, ...items.filter((item) => item.id === id).map((item) => item.version)),
    updateDraftFields: async (id: string, version: number, fields: Partial<Item>) => {
      const item = items.find((candidate) => candidate.id === id && candidate.version === version);
      if (!item) {
        return null;
      }
      Object.assign(item, fields, { updated_at: new Date() });
      return item;
    },
    softDelete: async (id: string, version: number) => {
      const item = items.find((candidate) => candidate.id === id && candidate.version === version);
      if (!item) {
        return null;
      }
      item.status = "DELETED";
      item.updated_at = new Date();
      return item;
    },
    setPublishing: async (id: string, version: number) => {
      const item = items.find((candidate) => candidate.id === id && candidate.version === version);
      if (!item) {
        return null;
      }
      item.status = "PUBLISHING";
      item.status_detail = null;
      item.updated_at = new Date();
      return item;
    },
    markPublished: async (id: string, version: number, published_by: string, runtime_ref: string | null) => {
      const item = items.find((candidate) => candidate.id === id && candidate.version === version);
      if (!item) {
        return null;
      }
      item.status = "PUBLISHED";
      item.published_by = published_by;
      item.published_at = new Date();
      item.runtime_ref = runtime_ref;
      item.status_detail = null;
      item.updated_at = new Date();
      return item;
    },
    markError: async (id: string, version: number, status_detail: string) => {
      const item = items.find((candidate) => candidate.id === id && candidate.version === version);
      if (!item) {
        return null;
      }
      item.status = "ERROR";
      item.status_detail = status_detail;
      item.updated_at = new Date();
      return item;
    }
  };

  const registries = {
    findActiveById: async (id: string) => (id === registry.id ? registry : id === otherRegistry.id ? otherRegistry : null)
  };

  const eventRepo = {
    create: async (event: unknown) => {
      events.push(event);
      return event;
    }
  };

  const transaction = async <T>(callback: (client: unknown) => Promise<T>) => callback({});

  return {
    service: new ConnectorsService(repo as never, registries as never, eventRepo as never, new ValidationService(), transaction as never),
    items,
    events
  };
};

describe("connectors service", () => {
  it("fails create without registry_id", async () => {
    await expect(makeService().service.createOrUpdate({ name: "x" })).rejects.toThrow(/registry_id is required/);
  });

  it("creates connector v1 without id and returns required shape", async () => {
    const { service } = makeService();
    const result = await service.createOrUpdate({
      registry_id: "reg_default",
      name: "Claims Service Bus",
      sub_type: "service-bus",
      config: serviceBusConfig
    });

    expect(result.statusCode).toBe(201);
    expect(result.body).toMatchObject({
      version: 1,
      registry_id: "reg_default",
      status: "DRAFT",
      sub_type: "service-bus",
      sub_type_version: 1
    });
    expect(result.body.id).toMatch(/^service_bus_[a-f0-9]{4}$/);
  });

  it("rejects non-connector types", async () => {
    await expect(
      makeService().service.createOrUpdate({
        registry_id: "reg_default",
        name: "Bad",
        type: "agent",
        sub_type: "service-bus",
        config: serviceBusConfig
      })
    ).rejects.toThrow(/type = connector/);

    await expect(
      makeService().service.createOrUpdate({
        registry_id: "reg_default",
        name: "Bad",
        type: "workflow",
        sub_type: "service-bus",
        config: serviceBusConfig
      })
    ).rejects.toThrow(/type = connector/);
  });

  it("rejects unknown sub_type, invalid config, and non-empty dependencies", async () => {
    await expect(
      makeService().service.createOrUpdate({ registry_id: "reg_default", name: "Bad", sub_type: "unknown", config: {} })
    ).rejects.toThrow(/Unknown connector/);

    await expect(
      makeService().service.createOrUpdate({
        registry_id: "reg_default",
        name: "Bad",
        sub_type: "service-bus",
        config: { namespace: "claims" }
      })
    ).rejects.toThrow(/Config validation failed/);

    await expect(
      makeService().service.createOrUpdate({
        registry_id: "reg_default",
        name: "Bad",
        sub_type: "service-bus",
        config: serviceBusConfig,
        dependencies: [{ id: "x", version: 1 }]
      })
    ).rejects.toThrow(/dependencies must be \[\]/);
  });

  it("updates same latest DRAFT or ERROR version when id is provided", async () => {
    const { service, items } = makeService([makeConnector()]);
    const draftResult = await service.createOrUpdate({
      id: "service_bus_a3f9",
      registry_id: "reg_default",
      name: "Updated",
      config: { topic: "claims-updated" }
    });

    expect(draftResult.statusCode).toBe(200);
    expect(draftResult.body.version).toBe(1);
    expect(items[0].name).toBe("Updated");
    expect(items[0].config.topic).toBe("claims-updated");

    items[0].status = "ERROR";
    const errorResult = await service.createOrUpdate({
      id: "service_bus_a3f9",
      registry_id: "reg_default",
      config: { topic: "claims-error" }
    });

    expect(errorResult.statusCode).toBe(200);
    expect(errorResult.body.version).toBe(1);
    expect(items[0].config.topic).toBe("claims-error");
  });

  it("creates version + 1 from latest PUBLISHED and rejects PUBLISHING/DELETED latest", async () => {
    const { service, items } = makeService([makeConnector({ status: "PUBLISHED" })]);
    const result = await service.createOrUpdate({
      id: "service_bus_a3f9",
      registry_id: "reg_default",
      config: serviceBusConfig
    });

    expect(result.statusCode).toBe(201);
    expect(result.body.version).toBe(2);
    expect(items).toHaveLength(2);

    await expect(
      makeService([makeConnector({ status: "PUBLISHING" })]).service.createOrUpdate({
        id: "service_bus_a3f9",
        registry_id: "reg_default"
      })
    ).rejects.toThrow(/PUBLISHING/);

    await expect(
      makeService([makeConnector({ status: "DELETED" })]).service.createOrUpdate({
        id: "service_bus_a3f9",
        registry_id: "reg_default"
      })
    ).rejects.toThrow(/deleted/);
  });

  it("requires registry_id for list and filters connectors", async () => {
    const { service } = makeService([
      makeConnector({ id: "service_bus_a3f9", status: "DRAFT", status_detail: "connection ok" }),
      makeConnector({ id: "mcp_b2c3", sub_type: "mcp", config: { transport: "http", url: "https://mcp.example" }, status: "PUBLISHED" }),
      makeConnector({ id: "other_c1", registry_id: "reg_other" }),
      makeConnector({ id: "agent_like", type: "agent" as never })
    ]);

    await expect(service.list({})).rejects.toThrow(/registry_id is required/);
    await expect(service.list({ registry_id: "reg_default" })).resolves.toHaveLength(2);
    await expect(service.list({ registry_id: "reg_default", status: "DRAFT" })).resolves.toHaveLength(1);
    await expect(service.list({ registry_id: "reg_default", status: "DRAFT,PUBLISHED" })).resolves.toHaveLength(2);
    await expect(service.list({ registry_id: "reg_default", config_key: "namespace" })).resolves.toHaveLength(1);
    await expect(service.list({ registry_id: "reg_default", status_detail: "connection" })).resolves.toHaveLength(1);
    await expect(service.list({ registry_id: "reg_default", id: "mcp_b2c3" })).resolves.toHaveLength(1);
  });

  it("gets one connector and all versions with registry_id checks", async () => {
    const { service } = makeService([makeConnector(), makeConnector({ version: 2, status: "PUBLISHED" })]);

    await expect(service.get("service_bus_a3f9", 1, {})).rejects.toThrow(/registry_id is required/);
    await expect(service.get("service_bus_a3f9", 1, { registry_id: "reg_other" })).rejects.toThrow(/not found/);
    await expect(service.get("service_bus_a3f9", 1, { registry_id: "reg_default" })).resolves.toMatchObject({
      id: "service_bus_a3f9"
    });
    await expect(service.versions("service_bus_a3f9", { registry_id: "reg_default" })).resolves.toHaveLength(2);
  });

  it("patch merges config and rejects non-empty dependencies", async () => {
    const { service, items } = makeService([makeConnector()]);

    await expect(
      service.update(
        "service_bus_a3f9",
        1,
        { registry_id: "reg_default", dependencies: [{ id: "x", version: 1 }] },
        {}
      )
    ).rejects.toThrow(/dependencies must be \[\]/);

    const result = await service.update(
      "service_bus_a3f9",
      1,
      { registry_id: "reg_default", config: { topic: "patched" } },
      {}
    );

    expect(result).toMatchObject({ id: "service_bus_a3f9", version: 1, registry_id: "reg_default" });
    expect(items[0].config.namespace).toBe(serviceBusConfig.namespace);
    expect(items[0].config.topic).toBe("patched");
  });

  it("publishes connector with immediate PUBLISHING, null runtime_ref, and success event", async () => {
    const { service, items, events } = makeService([makeConnector()]);

    await expect(service.requestPublish("service_bus_a3f9", 1, {})).rejects.toThrow(/registry_id is required/);
    const result = await service.requestPublish("service_bus_a3f9", 1, { registry_id: "reg_default" });

    expect(result).toMatchObject({ id: "service_bus_a3f9", version: 1, registry_id: "reg_default", status: "PUBLISHING" });
    await service.processPublish("service_bus_a3f9", 1, "beta_user");

    expect(items[0].status).toBe("PUBLISHED");
    expect(items[0].runtime_ref).toBeNull();
    expect(events).toContainEqual(expect.objectContaining({ type: "publish_succeeded" }));
  });

  it("publish failure writes status_detail and publish_failed event", async () => {
    const { service, items, events } = makeService([
      makeConnector({ config: { ...serviceBusConfig, simulate_validation_failure: true } })
    ]);

    await service.processPublish("service_bus_a3f9", 1, "beta_user");

    expect(items[0].status).toBe("ERROR");
    expect(items[0].status_detail).toMatch(/Connector validation failed/);
    expect(events).toContainEqual(expect.objectContaining({ type: "publish_failed" }));
  });

  it("deletes DRAFT/ERROR connectors and rejects PUBLISHED connectors", async () => {
    const { service } = makeService([makeConnector()]);

    await expect(service.softDelete("service_bus_a3f9", 1, {}, {})).rejects.toThrow(/registry_id is required/);
    await expect(service.softDelete("service_bus_a3f9", 1, {}, { registry_id: "reg_default" })).resolves.toMatchObject({
      status: "DELETED",
      message: "Deleted"
    });

    await expect(
      makeService([makeConnector({ status: "PUBLISHED" })]).service.softDelete("service_bus_a3f9", 1, {}, {
        registry_id: "reg_default"
      })
    ).rejects.toThrow(/Only DRAFT or ERROR/);
  });

  it("POST delete body alias and explicit create-from-version work", async () => {
    const deleteScope = makeService([makeConnector({ status: "ERROR" })]);
    await expect(
      deleteScope.service.softDeleteFromBody({ id: "service_bus_a3f9", version: 1, registry_id: "reg_default" })
    ).resolves.toMatchObject({ status: "DELETED", message: "Deleted" });

    const versionScope = makeService([makeConnector({ status: "PUBLISHED" })]);
    await expect(
      versionScope.service.createFromVersion("service_bus_a3f9", 1, { registry_id: "reg_default" })
    ).resolves.toMatchObject({ id: "service_bus_a3f9", version: 2, status: "DRAFT" });
  });
});
