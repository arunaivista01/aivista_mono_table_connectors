import { getPool, Queryable } from "./pool";

import pg from "pg";

export const query = <T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params?: unknown[]) =>
  getPool().query<T>(text, params);

export const withTransaction = async <T>(callback: (client: Queryable) => Promise<T>): Promise<T> => {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
