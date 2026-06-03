import { RequestHandler } from "express";
import { registriesService } from "../services/registries.service";

export const createRegistry: RequestHandler = async (req, res) => {
  const registry = await registriesService.create(req.body);
  res.status(201).json({ data: registry });
};

export const listRegistries: RequestHandler = async (req, res) => {
  const registries = await registriesService.list(req.query as Record<string, unknown>);
  res.json({ data: registries });
};

export const getRegistry: RequestHandler = async (req, res) => {
  const registry = await registriesService.get(req.params.id);
  res.json({ data: registry });
};

export const deleteRegistry: RequestHandler = async (req, res) => {
  const registry = await registriesService.softDelete(req.params.id);
  res.json({ data: registry });
};
