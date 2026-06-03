import { Router } from "express";
import { listItemEvents, markItemEventRead } from "../controllers/itemEvents.controller";
import { asyncHandler } from "../middleware/asyncHandler";

export const itemEventsRoutes = Router();

itemEventsRoutes.get("/", asyncHandler(async (req, res, next) => listItemEvents(req, res, next)));
itemEventsRoutes.patch("/:id", asyncHandler(async (req, res, next) => markItemEventRead(req, res, next)));
