import { describe, expect, it } from "vitest";
import { Item } from "../src/types";
import { PublishService } from "../src/services/publish.service";

const makeItem = (overrides: Partial<Item> = {}): Item => ({
  id: "claims_workflow_x9z1",
  version: 1,
  name: "Claims Intake Workflow",
  description: "Demo workflow",
  type: "workflow",
  sub_type: "workflow",
  registry_id: "reg_insurance",
  sub_type_version: 1,
  status: "DRAFT",
  config: {
    nodes: [{ id: "extract", item_id: "idp_agent_a3f9", item_version: 1 }],
    edges: []
  },
  dependencies: [{ id: "idp_agent_a3f9", version: 1 }],
  runtime_ref: null,
  status_detail: null,
  author: "beta_user",
  published_by: null,
  published_at: null,
  created_at: new Date(),
  updated_at: new Date(),
  ...overrides
});

const makePublishService = (dependencyStatus: Item["status"]) => {
  const events: unknown[] = [];
  let item = makeItem({ status: "PUBLISHING" });
  const dependency = makeItem({
    id: "idp_agent_a3f9",
    name: "IDP Agent",
    type: "agent",
    sub_type: "idp_agent",
    config: { schema_ids: ["insurance_claim_schema"], model_id: "claude-haiku-4-5" },
    dependencies: [],
    status: dependencyStatus
  });

  const items = {
    findByIdVersion: async (id: string) => (id === item.id ? item : dependency),
    setPublishing: async () => {
      item = { ...item, status: "PUBLISHING" };
      return item;
    },
    markPublished: async (_id: string, _version: number, published_by: string, runtime_ref: string | null) => {
      item = { ...item, status: "PUBLISHED", published_by, runtime_ref };
      return item;
    },
    markError: async (_id: string, _version: number, status_detail: string) => {
      item = { ...item, status: "ERROR", status_detail };
      return item;
    }
  };

  const eventRepo = {
    create: async (event: unknown) => {
      events.push(event);
      return event;
    }
  };

  return { service: new PublishService(items as never, eventRepo as never), getItem: () => item, events };
};

describe("publish service", () => {
  it("publishes successfully and creates a success event", async () => {
    const { service, getItem, events } = makePublishService("PUBLISHED");

    await service.processPublish("claims_workflow_x9z1", 1, "beta_user");

    expect(getItem().status).toBe("PUBLISHED");
    expect(getItem().runtime_ref).toBe("fake://workflow/claims_workflow_x9z1/1");
    expect(events).toContainEqual(expect.objectContaining({ type: "publish_succeeded" }));
  });

  it("fails publish when a dependency is not published", async () => {
    const { service, getItem, events } = makePublishService("DRAFT");

    await service.processPublish("claims_workflow_x9z1", 1, "beta_user");

    expect(getItem().status).toBe("ERROR");
    expect(getItem().status_detail).toMatch(/Dependency must be PUBLISHED/);
    expect(events).toContainEqual(expect.objectContaining({ type: "publish_failed" }));
  });
});
