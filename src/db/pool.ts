import pg from "pg";
import { env } from "../config/env";

export const pool = new pg.Pool({
  connectionString: env.databaseUrl
});

export interface Queryable {
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<pg.QueryResult<T>>;
}
