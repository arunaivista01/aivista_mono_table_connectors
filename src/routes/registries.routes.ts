import { Router } from "express";
import {
  createRegistry,
  deleteRegistry,
  getRegistry,
  listRegistries
} from "../controllers/registries.controller";
import { asyncHandler } from "../middleware/asyncHandler";

export const registriesRoutes = Router();

registriesRoutes.post("/", asyncHandler(async (req, res, next) => createRegistry(req, res, next)));
registriesRoutes.get("/", asyncHandler(async (req, res, next) => listRegistries(req, res, next)));
registriesRoutes.get("/:id", asyncHandler(async (req, res, next) => getRegistry(req, res, next)));
registriesRoutes.delete("/:id", asyncHandler(async (req, res, next) => deleteRegistry(req, res, next)));
