import path from "path";
import { env } from "../src/config/env";
import { runSql, runSqlFile } from "./runSql";

const migrationPath = env.schemaMigrationPath;
const seedPath = path.resolve(process.cwd(), process.env.SEED_SQL_FILE ?? path.join("seeds", "seed.sql"));

const resetSql = `
DROP TABLE IF EXISTS item_events;
DROP TABLE IF EXISTS items;
DROP TABLE IF EXISTS registries;
`;

Promise.resolve()
  .then(() => runSql(resetSql))
  .then(() => runSqlFile(migrationPath))
  .then(() => runSqlFile(seedPath))
  .then(() => {
    console.log("Reset documented app tables and applied seed data");
  })
  .catch((error) => {
    console.error("Reset failed", error);
    process.exit(1);
  });
