import { Queryable } from "../db/pool";
import { query } from "../db/query";
import { Dependency, Item, ItemStatus, ItemType } from "../types";

export interface CreateItemRecord {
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
  published_at: Date | null;
}

export interface ConnectorFilters {
  registry_id: string;
  id?: string;
  statuses?: ItemStatus[];
  config_key?: string;
  status_detail?: string;
}

export interface ItemUpdateFields {
  name?: string;
  description?: string | null;
  config?: Record<string, unknown>;
  dependencies?: Dependency[];
}

export class ItemsRepository {
  async create(input: CreateItemRecord, client?: Queryable): Promise<Item> {
    const db = client ?? { query };
    const result = await db.query<Item>(
      `
      INSERT INTO items (
        id,
        version,
        name,
        description,
        type,
        sub_type,
        registry_id,
        sub_type_version,
        status,
        config,
        dependencies,
        runtime_ref,
        status_detail,
        author,
        published_by,
        published_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10::jsonb, $11::jsonb, $12, $13, $14, $15, $16
      )
      RETURNING *
      `,
      [
        input.id,
        input.version,
        input.name,
        input.description,
        input.type,
        input.sub_type,
        input.registry_id,
        input.sub_type_version,
        input.status,
        JSON.stringify(input.config),
        JSON.stringify(input.dependencies),
        input.runtime_ref,
        input.status_detail,
        input.author,
        input.published_by,
        input.published_at
      ]
    );
    return result.rows[0];
  }

  async listConnectors(filters: ConnectorFilters): Promise<Item[]> {
    const clauses = ["type = 'connector'", "registry_id = $1"];
    const params: unknown[] = [filters.registry_id];

    if (filters.id) {
      params.push(filters.id);
      clauses.push(`id = $${params.length}`);
    }

    if (filters.statuses?.length) {
      params.push(filters.statuses);
      clauses.push(`status = ANY($${params.length}::text[])`);
    }

    if (filters.config_key) {
      params.push(filters.config_key);
      clauses.push(`config ? $${params.length}`);
    }

    if (filters.status_detail) {
      params.push(`%${filters.status_detail}%`);
      clauses.push(`status_detail ILIKE $${params.length}`);
    }

    const result = await query<Item>(
      `
      SELECT *
      FROM items
      WHERE ${clauses.join(" AND ")}
      ORDER BY id ASC, version ASC
      `,
      params
    );
    return result.rows;
  }

  async listConnectorVersions(id: string, registryId: string): Promise<Item[]> {
    const result = await query<Item>(
      `
      SELECT *
      FROM items
      WHERE id = $1
        AND registry_id = $2
        AND type = 'connector'
      ORDER BY version ASC
      `,
      [id, registryId]
    );
    return result.rows;
  }

  async findConnectorByIdVersion(
    id: string,
    version: number,
    registryId: string,
    client?: Queryable
  ): Promise<Item | null> {
    const db = client ?? { query };
    const result = await db.query<Item>(
      `
      SELECT *
      FROM items
      WHERE id = $1
        AND version = $2
        AND registry_id = $3
        AND type = 'connector'
      `,
      [id, version, registryId]
    );
    return result.rows[0] ?? null;
  }

  async findLatestConnectorById(id: string, client?: Queryable): Promise<Item | null> {
    const db = client ?? { query };
    const result = await db.query<Item>(
      `
      SELECT *
      FROM items
      WHERE id = $1
        AND type = 'connector'
      ORDER BY version DESC
      LIMIT 1
      `,
      [id]
    );
    return result.rows[0] ?? null;
  }

  async findByIdVersion(id: string, version: number, client?: Queryable): Promise<Item | null> {
    const db = client ?? { query };
    const result = await db.query<Item>(
      `
      SELECT *
      FROM items
      WHERE id = $1
        AND version = $2
      `,
      [id, version]
    );
    return result.rows[0] ?? null;
  }

  async getMaxVersion(id: string, client?: Queryable): Promise<number> {
    const db = client ?? { query };
    const result = await db.query<{ max_version: number | null }>(
      `
      SELECT MAX(version) AS max_version
      FROM items
      WHERE id = $1
      `,
      [id]
    );
    return result.rows[0]?.max_version ?? 0;
  }

  async updateDraftFields(id: string, version: number, fields: ItemUpdateFields): Promise<Item | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];

    if (fields.name !== undefined) {
      params.push(fields.name);
      assignments.push(`name = $${params.length}`);
    }
    if (fields.description !== undefined) {
      params.push(fields.description);
      assignments.push(`description = $${params.length}`);
    }
    if (fields.config !== undefined) {
      params.push(JSON.stringify(fields.config));
      assignments.push(`config = $${params.length}::jsonb`);
    }
    if (fields.dependencies !== undefined) {
      params.push(JSON.stringify(fields.dependencies));
      assignments.push(`dependencies = $${params.length}::jsonb`);
    }

    params.push(id, version);

    const result = await query<Item>(
      `
      UPDATE items
      SET ${assignments.join(", ")}, updated_at = now()
      WHERE id = $${params.length - 1}
        AND version = $${params.length}
      RETURNING *
      `,
      params
    );
    return result.rows[0] ?? null;
  }

  async softDelete(id: string, version: number): Promise<Item | null> {
    const result = await query<Item>(
      `
      UPDATE items
      SET status = 'DELETED',
          updated_at = now()
      WHERE id = $1
        AND version = $2
      RETURNING *
      `,
      [id, version]
    );
    return result.rows[0] ?? null;
  }

  async setPublishing(id: string, version: number): Promise<Item | null> {
    const result = await query<Item>(
      `
      UPDATE items
      SET status = 'PUBLISHING',
          status_detail = NULL,
          updated_at = now()
      WHERE id = $1
        AND version = $2
      RETURNING *
      `,
      [id, version]
    );
    return result.rows[0] ?? null;
  }

  async markPublished(
    id: string,
    version: number,
    publishedBy: string,
    runtimeRef: string | null
  ): Promise<Item | null> {
    const result = await query<Item>(
      `
      UPDATE items
      SET status = 'PUBLISHED',
          status_detail = NULL,
          published_by = $3,
          published_at = now(),
          runtime_ref = $4,
          updated_at = now()
      WHERE id = $1
        AND version = $2
      RETURNING *
      `,
      [id, version, publishedBy, runtimeRef]
    );
    return result.rows[0] ?? null;
  }

  async markError(id: string, version: number, statusDetail: string): Promise<Item | null> {
    const result = await query<Item>(
      `
      UPDATE items
      SET status = 'ERROR',
          status_detail = $3,
          updated_at = now()
      WHERE id = $1
        AND version = $2
      RETURNING *
      `,
      [id, version, statusDetail]
    );
    return result.rows[0] ?? null;
  }
}

export const itemsRepository = new ItemsRepository();
