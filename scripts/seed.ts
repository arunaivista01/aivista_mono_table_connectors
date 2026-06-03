import path from "path";
import { runSqlFile } from "./runSql";

const seedPath = path.resolve(process.cwd(), "seeds", "seed.sql");

runSqlFile(seedPath)
  .then(() => {
    console.log("Applied seeds/seed.sql");
  })
  .catch((error) => {
    console.error("Seed failed", error);
    process.exit(1);
  });
