import { query } from "../db/query";
import { ItemEvent, ItemEventType } from "../types";

export interface ItemEventWithItem extends ItemEvent {
  item_name: string;
  item_type: string;
}

export class ItemEventsRepository {
  async create(input: {
    item_id: string;
    item_version: number;
    user_id: string;
    type: ItemEventType;
    message: string;
    read?: boolean;
  }): Promise<ItemEvent> {
    const result = await query<ItemEvent>(
      `
      INSERT INTO item_events (item_id, item_version, user_id, type, message, read)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [input.item_id, input.item_version, input.user_id, input.type, input.message, input.read ?? false]
    );
    return result.rows[0];
  }

  async list(input: {
    include_read: boolean;
    user_id?: string;
  }): Promise<ItemEventWithItem[]> {
    const params: unknown[] = [];
    const clauses: string[] = [];

    if (!input.include_read) {
      clauses.push("e.read = false");
    }

    if (input.user_id) {
      params.push(input.user_id);
      clauses.push(`e.user_id = $${params.length}`);
    }

    const result = await query<ItemEventWithItem>(
      `
      SELECT
        e.id,
        e.item_id,
        e.item_version,
        e.user_id,
        e.type,
        e.message,
        e.read,
        e.created_at,
        i.name AS item_name,
        i.type AS item_type
      FROM item_events e
      JOIN items i
        ON i.id = e.item_id
       AND i.version = e.item_version
      ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
      ORDER BY e.created_at DESC
      `,
      params
    );
    return result.rows;
  }

  async markRead(id: string): Promise<ItemEvent | null> {
    const result = await query<ItemEvent>(
      `
      UPDATE item_events
      SET read = true
      WHERE id = $1
      RETURNING *
      `,
      [id]
    );
    return result.rows[0] ?? null;
  }
}

export const itemEventsRepository = new ItemEventsRepository();
