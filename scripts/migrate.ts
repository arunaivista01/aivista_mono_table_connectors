import { env } from "../src/config/env";
import { ensureDatabaseSchema } from "../src/db/schema";

ensureDatabaseSchema()
  .then(() => {
    console.log(`Applied schema migration: ${env.schemaMigrationPath}`);
  })
  .catch((error) => {
    console.error("Migration failed", error);
    process.exit(1);
  });
