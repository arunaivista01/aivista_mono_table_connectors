import { app } from "./app";
import { env } from "./config/env";
import { catalogService } from "./services/catalog.service";

catalogService.assertLoaded();

app.listen(env.port, () => {
  console.log(`mono_table_app listening on port ${env.port}`);
});
