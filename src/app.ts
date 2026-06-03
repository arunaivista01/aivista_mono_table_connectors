import express from "express";
import { catalogRoutes } from "./routes/catalog.routes";
import { docsRoutes } from "./routes/docs.routes";
import { healthRoutes } from "./routes/health.routes";
import { itemEventsRoutes } from "./routes/itemEvents.routes";
import { itemsRoutes } from "./routes/items.routes";
import { registriesRoutes } from "./routes/registries.routes";
import { errorMiddleware } from "./middleware/error.middleware";
import { notFoundMiddleware } from "./middleware/notFound.middleware";

export const createApp = () => {
  const app = express();

  app.use(express.json());

  app.get("/", (_req, res) => {
    res.json({
      status: "ok",
      service: "mono_table_app",
      links: {
        health: "/health",
        registries: "/api/registries",
        items: "/api/items",
        item_events: "/api/item-events",
        catalog_agents: "/api/catalog/agents",
        catalog_connectors: "/api/catalog/connectors",
        provider_models: "/api/catalog/provider-models",
        swagger_ui: "/api-docs",
        openapi_json: "/openapi.json"
      }
    });
  });

  app.use(docsRoutes);
  app.use("/health", healthRoutes);
  app.use("/api/catalog", catalogRoutes);
  app.use("/api/registries", registriesRoutes);
  app.use("/api/items", itemsRoutes);
  app.use("/api/item-events", itemEventsRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};

export const app = createApp();
