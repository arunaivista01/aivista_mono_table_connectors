import { Router } from "express";
import { getConnectors } from "../controllers/catalog.controller";
import { asyncHandler } from "../middleware/asyncHandler";

export const catalogRoutes = Router();

catalogRoutes.get("/connectors", asyncHandler(async (req, res, next) => getConnectors(req, res, next)));
