import { RequestHandler } from "express";
import { catalogService } from "../services/catalog.service";

export const getAgents: RequestHandler = (_req, res) => {
  res.json({ data: catalogService.getCatalog() });
};

export const getConnectors: RequestHandler = (_req, res) => {
  res.json({ data: catalogService.getConnectors() });
};

export const getProviderModels: RequestHandler = (req, res) => {
  const provider = typeof req.query.provider === "string" ? req.query.provider : undefined;
  res.json({ data: catalogService.getProviderMappings(provider) });
};
