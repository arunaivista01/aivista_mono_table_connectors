import fs from "fs";
import pg from "pg";
import { env } from "../src/config/env";

export const runSqlFile = async (filePath: string) => {
  const sql = fs.readFileSync(filePath, "utf8");
  const client = new pg.Client({ connectionString: env.databaseUrl });

  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
};

export const runSql = async (sql: string) => {
  const client = new pg.Client({ connectionString: env.databaseUrl });

  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
};
