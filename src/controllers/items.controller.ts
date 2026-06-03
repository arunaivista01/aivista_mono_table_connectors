import { RequestHandler } from "express";
import { itemsService } from "../services/items.service";
import { publishService } from "../services/publish.service";
import { validationError } from "../types/errors";

export const createItem: RequestHandler = async (req, res) => {
  const item = await itemsService.create(req.body);
  res.status(201).json({ data: item });
};

export const listItems: RequestHandler = async (req, res) => {
  const items = await itemsService.list(req.query as Record<string, unknown>);
  res.json({ data: items });
};

export const getItem: RequestHandler = async (req, res) => {
  const item = await itemsService.get(req.params.id, parseVersion(req.params.version));
  res.json({ data: item });
};

export const updateItem: RequestHandler = async (req, res) => {
  const item = await itemsService.update(req.params.id, parseVersion(req.params.version), req.body);
  res.json({ data: item });
};

export const deleteItem: RequestHandler = async (req, res) => {
  const item = await itemsService.softDelete(req.params.id, parseVersion(req.params.version));
  res.json({ data: item });
};

export const createItemFromVersion: RequestHandler = async (req, res) => {
  const item = await itemsService.createFromVersion(req.params.id, parseVersion(req.params.version), req.body);
  res.status(201).json({ data: item });
};

export const publishItem: RequestHandler = async (req, res) => {
  const item = await publishService.requestPublish(req.params.id, parseVersion(req.params.version), req.body ?? {});
  res.status(202).json({ data: item });
};

const parseVersion = (value: string) => {
  const version = Number(value);
  if (!Number.isInteger(version) || version < 1) {
    throw validationError("version must be a positive integer");
  }
  return version;
};
