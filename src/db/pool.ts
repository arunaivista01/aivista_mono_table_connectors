import pg from "pg";
import { getDatabaseConfig } from "../config/env";

let pool: pg.Pool | undefined;

export const getPool = () => {
  if (!pool) {
    pool = new pg.Pool(getDatabaseConfig());
  }
  return pool;
};

export const closePool = async () => {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
};

export interface Queryable {
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<pg.QueryResult<T>>;
}
