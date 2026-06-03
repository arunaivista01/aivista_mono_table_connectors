import { ItemEventsRepository, itemEventsRepository } from "../repositories/itemEvents.repository";
import { notFoundError } from "../types/errors";

export class ItemEventsService {
  constructor(private readonly events: ItemEventsRepository = itemEventsRepository) {}

  async list(query: Record<string, unknown>) {
    return this.events.list({
      include_read: query.include_read === "true",
      user_id: typeof query.user_id === "string" && query.user_id.trim() ? query.user_id : undefined
    });
  }

  async markRead(id: string) {
    const event = await this.events.markRead(id);
    if (!event) {
      throw notFoundError(`Item event not found: ${id}`);
    }
    return event;
  }
}

export const itemEventsService = new ItemEventsService();
