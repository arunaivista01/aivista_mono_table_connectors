import express from "express";
import { catalogRoutes } from "./routes/catalog.routes";
import { connectorsRoutes } from "./routes/connectors.routes";
import { docsRoutes } from "./routes/docs.routes";
import { healthRoutes } from "./routes/health.routes";
import { itemEventsRoutes } from "./routes/itemEvents.routes";
import { registriesRoutes } from "./routes/registries.routes";
import { errorMiddleware } from "./middleware/error.middleware";
import { notFoundMiddleware } from "./middleware/notFound.middleware";

export const createApp = () => {
  const app = express();

  app.use(express.json());

  app.use(docsRoutes);
  app.use("/health", healthRoutes);
  app.use("/api/catalog", catalogRoutes);
  app.use("/api/registries", registriesRoutes);
  app.use("/api/connectors", connectorsRoutes);
  app.use("/api/item-events", itemEventsRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};

export const app = createApp();
