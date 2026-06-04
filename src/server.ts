import { app } from "./app";
import { env } from "./config/env";
import { ensureDatabaseSchema } from "./db/schema";
import { catalogService } from "./services/catalog.service";

const startServer = async () => {
  catalogService.assertLoaded();

  if (env.autoMigrate) {
    await ensureDatabaseSchema();
  }

  app.listen(env.port, () => {
    console.log(`${env.appName} listening on port ${env.port}`);
  });
};

startServer().catch((error) => {
  console.error(`${env.appName} failed to start`, error);
  process.exit(1);
});
