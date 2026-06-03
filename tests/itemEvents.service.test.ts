import { describe, expect, it } from "vitest";
import { ItemEventsService } from "../src/services/itemEvents.service";

describe("item events service", () => {
  it("marks an event read", async () => {
    const service = new ItemEventsService({
      markRead: async (id: string) => ({
        id,
        item_id: "idp_agent_a3f9",
        item_version: 1,
        user_id: "beta_user",
        type: "publish_succeeded",
        message: "ok",
        read: true,
        created_at: new Date()
      }),
      listByNamespace: async () => []
    } as never);

    await expect(service.markRead("event-1")).resolves.toMatchObject({ read: true });
  });
});
