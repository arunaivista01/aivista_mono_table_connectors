import path from "path";
import { runSqlFile } from "./runSql";

const migrationPath = path.resolve(process.cwd(), "migrations", "001_init.sql");

runSqlFile(migrationPath)
  .then(() => {
    console.log("Applied migrations/001_init.sql");
  })
  .catch((error) => {
    console.error("Migration failed", error);
    process.exit(1);
  });
