import { RequestHandler } from "express";
import { catalogService } from "../services/catalog.service";

export const getConnectors: RequestHandler = (_req, res) => {
  res.json({ data: catalogService.getConnectors() });
};
