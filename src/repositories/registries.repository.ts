import { Queryable } from "../db/pool";
import { query } from "../db/query";
import { Registry } from "../types";

export interface CreateRegistryRecord {
  id: string;
  name: string;
  author: string;
}

export class RegistriesRepository {
  async create(input: CreateRegistryRecord, client?: Queryable): Promise<Registry> {
    const db = client ?? { query };
    const result = await db.query<Registry>(
      `
      INSERT INTO registries (id, name, author, status)
      VALUES ($1, $2, $3, 'ACTIVE')
      RETURNING id, name, author, status
      `,
      [input.id, input.name, input.author]
    );
    return result.rows[0];
  }

  async list(includeDeleted = false): Promise<Registry[]> {
    const statusClause = includeDeleted ? "" : "WHERE status = 'ACTIVE'";
    const result = await query<Registry>(
      `
      SELECT id, name, author, status
      FROM registries
      ${statusClause}
      ORDER BY name ASC
      `
    );
    return result.rows;
  }

  async findById(id: string, client?: Queryable): Promise<Registry | null> {
    const db = client ?? { query };
    const result = await db.query<Registry>(
      `
      SELECT id, name, author, status
      FROM registries
      WHERE id = $1
      `,
      [id]
    );
    return result.rows[0] ?? null;
  }

  async findActiveById(id: string, client?: Queryable): Promise<Registry | null> {
    const db = client ?? { query };
    const result = await db.query<Registry>(
      `
      SELECT id, name, author, status
      FROM registries
      WHERE id = $1
        AND status = 'ACTIVE'
      `,
      [id]
    );
    return result.rows[0] ?? null;
  }

  async findBlockingConnector(registryId: string) {
    const result = await query<Pick<Registry, "id"> & { version: number; name: string; status: string }>(
      `
      SELECT id, version, name, status
      FROM items
      WHERE registry_id = $1
        AND type = 'connector'
        AND status != 'DELETED'
      LIMIT 1
      `,
      [registryId]
    );
    return result.rows[0] ?? null;
  }

  async softDelete(id: string): Promise<Registry | null> {
    const result = await query<Registry>(
      `
      UPDATE registries
      SET status = 'DELETED'
      WHERE id = $1
      RETURNING id, name, author, status
      `,
      [id]
    );
    return result.rows[0] ?? null;
  }
}

export const registriesRepository = new RegistriesRepository();
