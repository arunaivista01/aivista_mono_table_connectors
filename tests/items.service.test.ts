import { describe, expect, it } from "vitest";
import { ItemsService } from "../src/services/items.service";
import { ValidationService } from "../src/services/validation.service";
import { Item, Registry } from "../src/types";

const registry: Registry = {
  id: "reg_default",
  name: "Default Registry",
  author: "beta_user",
  status: "ACTIVE"
};

const baseItem: Item = {
  id: "idp_agent_a3f9",
  version: 1,
  name: "IDP Agent",
  description: "Extracts fields",
  type: "agent",
  sub_type: "idp_agent",
  registry_id: "reg_default",
  sub_type_version: 1,
  status: "DRAFT",
  config: { schema_ids: ["insurance_claim_schema"], model_id: "claude-haiku-4-5" },
  dependencies: [],
  runtime_ref: null,
  status_detail: null,
  author: "beta_user",
  published_by: null,
  published_at: null,
  created_at: new Date(),
  updated_at: new Date()
};

const serviceWithItem = (item: Item) => {
  const items = {
    create: async (record: Partial<Item>) => ({
      ...record,
      created_at: new Date(),
      updated_at: new Date()
    }),
    list: async () => [item],
    findByIdVersion: async () => item,
    getMaxVersion: async () => item.version,
    updateDraftFields: async (_id: string, _version: number, fields: Partial<Item>) => ({ ...item, ...fields }),
    softDelete: async () => ({ ...item, status: "DELETED" }),
    setPublishing: async () => ({ ...item, status: "PUBLISHING" }),
    markPublished: async () => ({ ...item, status: "PUBLISHED" }),
    markError: async (_id: string, _version: number, status_detail: string) => ({ ...item, status: "ERROR", status_detail })
  };
  const registries = {
    findActiveById: async () => registry
  };
  const transaction = async <T>(callback: (client: unknown) => Promise<T>) => callback({});

  return new ItemsService(items as never, registries as never, new ValidationService(), transaction as never);
};

describe("items service", () => {
  it("creates an item with server-generated id and version 1", async () => {
    const item = await serviceWithItem(baseItem).create({
      name: "New IDP Agent",
      type: "agent",
      sub_type: "idp_agent",
      registry_id: "reg_default",
      config: { schema_ids: ["insurance_claim_schema"], model_id: "claude-haiku-4-5" },
      dependencies: []
    });

    expect(item.id).toMatch(/^idp_agent_[a-f0-9]{4}$/);
    expect(item.version).toBe(1);
    expect(item.status).toBe("DRAFT");
  });

  it("rejects caller-provided ids", async () => {
    await expect(
      serviceWithItem(baseItem).create({
        id: "manual",
        name: "New IDP Agent",
        type: "agent",
        sub_type: "idp_agent",
        registry_id: "reg_default",
        config: { schema_ids: ["insurance_claim_schema"] }
      })
    ).rejects.toThrow(/must not be provided/);
  });

  it("updates draft items", async () => {
    const updated = await serviceWithItem(baseItem).update("idp_agent_a3f9", 1, { name: "Updated IDP Agent" });

    expect(updated.name).toBe("Updated IDP Agent");
  });

  it("rejects published item updates", async () => {
    await expect(
      serviceWithItem({ ...baseItem, status: "PUBLISHED" }).update("idp_agent_a3f9", 1, { name: "Nope" })
    ).rejects.toThrow(/Only DRAFT or ERROR/);
  });

  it("soft deletes draft items", async () => {
    const deleted = await serviceWithItem(baseItem).softDelete("idp_agent_a3f9", 1);

    expect(deleted.status).toBe("DELETED");
  });

  it("rejects published item delete", async () => {
    await expect(serviceWithItem({ ...baseItem, status: "PUBLISHED" }).softDelete("idp_agent_a3f9", 1)).rejects.toThrow(
      /Only DRAFT or ERROR/
    );
  });

  it("creates a draft version from a published source", async () => {
    const cloned = await serviceWithItem({ ...baseItem, status: "PUBLISHED" }).createFromVersion("idp_agent_a3f9", 1, {
      registry_id: "reg_default"
    });

    expect(cloned.id).toBe("idp_agent_a3f9");
    expect(cloned.version).toBe(2);
    expect(cloned.status).toBe("DRAFT");
    expect(cloned.runtime_ref).toBeNull();
  });

  it("rejects create-from-version from draft source", async () => {
    await expect(serviceWithItem(baseItem).createFromVersion("idp_agent_a3f9", 1, {})).rejects.toThrow(/PUBLISHED/);
  });
});
