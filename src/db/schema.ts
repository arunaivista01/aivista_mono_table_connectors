import fs from "fs/promises";
import pg from "pg";
import { env, getDatabaseConfig } from "../config/env";

export const ensureDatabaseSchema = async (migrationPath = env.schemaMigrationPath) => {
  const sql = await fs.readFile(migrationPath, "utf8");
  const client = new pg.Client(getDatabaseConfig());

  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
};
