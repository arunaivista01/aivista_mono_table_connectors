import { Router } from "express";
import { getAgents, getConnectors, getProviderModels } from "../controllers/catalog.controller";
import { asyncHandler } from "../middleware/asyncHandler";

export const catalogRoutes = Router();

catalogRoutes.get("/agents", asyncHandler(async (req, res, next) => getAgents(req, res, next)));
catalogRoutes.get("/connectors", asyncHandler(async (req, res, next) => getConnectors(req, res, next)));
catalogRoutes.get("/provider-models", asyncHandler(async (req, res, next) => getProviderModels(req, res, next)));
