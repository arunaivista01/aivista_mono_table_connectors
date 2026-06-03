import { Router } from "express";
import {
  createConnector,
  createConnectorFromVersion,
  deleteConnector,
  deleteConnectorFromBody,
  getConnector,
  getConnectorVersions,
  listConnectors,
  publishConnector,
  updateConnector
} from "../controllers/connectors.controller";
import { asyncHandler } from "../middleware/asyncHandler";

export const connectorsRoutes = Router();

connectorsRoutes.post("/", asyncHandler(async (req, res, next) => createConnector(req, res, next)));
connectorsRoutes.get("/", asyncHandler(async (req, res, next) => listConnectors(req, res, next)));
connectorsRoutes.post("/delete", asyncHandler(async (req, res, next) => deleteConnectorFromBody(req, res, next)));
connectorsRoutes.get("/:id/versions", asyncHandler(async (req, res, next) => getConnectorVersions(req, res, next)));
connectorsRoutes.post(
  "/:id/:version/publish",
  asyncHandler(async (req, res, next) => publishConnector(req, res, next))
);
connectorsRoutes.post(
  "/:id/:version",
  asyncHandler(async (req, res, next) => createConnectorFromVersion(req, res, next))
);
connectorsRoutes.get("/:id/:version", asyncHandler(async (req, res, next) => getConnector(req, res, next)));
connectorsRoutes.patch("/:id/:version", asyncHandler(async (req, res, next) => updateConnector(req, res, next)));
connectorsRoutes.delete("/:id/:version", asyncHandler(async (req, res, next) => deleteConnector(req, res, next)));
