import { Router } from "express";
import {
  createItem,
  createItemFromVersion,
  deleteItem,
  getItem,
  listItems,
  publishItem,
  updateItem
} from "../controllers/items.controller";
import { asyncHandler } from "../middleware/asyncHandler";

export const itemsRoutes = Router();

itemsRoutes.post("/", asyncHandler(async (req, res, next) => createItem(req, res, next)));
itemsRoutes.get("/", asyncHandler(async (req, res, next) => listItems(req, res, next)));
itemsRoutes.post("/:id/:version/publish", asyncHandler(async (req, res, next) => publishItem(req, res, next)));
itemsRoutes.post("/:id/:version", asyncHandler(async (req, res, next) => createItemFromVersion(req, res, next)));
itemsRoutes.get("/:id/:version", asyncHandler(async (req, res, next) => getItem(req, res, next)));
itemsRoutes.patch("/:id/:version", asyncHandler(async (req, res, next) => updateItem(req, res, next)));
itemsRoutes.delete("/:id/:version", asyncHandler(async (req, res, next) => deleteItem(req, res, next)));
