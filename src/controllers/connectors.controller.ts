import { RequestHandler } from "express";
import { connectorsService } from "../services/connectors.service";
import { validationError } from "../types/errors";

export const createConnector: RequestHandler = async (req, res) => {
  const result = await connectorsService.createOrUpdate(req.body ?? {});
  res.status(result.statusCode).json(result.body);
};

export const listConnectors: RequestHandler = async (req, res) => {
  const connectors = await connectorsService.list(req.query as Record<string, unknown>);
  res.json({ data: connectors });
};

export const getConnector: RequestHandler = async (req, res) => {
  const connector = await connectorsService.get(
    req.params.id,
    parseVersion(req.params.version),
    req.query as Record<string, unknown>
  );
  res.json({ data: connector });
};

export const getConnectorVersions: RequestHandler = async (req, res) => {
  const connectors = await connectorsService.versions(req.params.id, req.query as Record<string, unknown>);
  res.json({ data: connectors });
};

export const updateConnector: RequestHandler = async (req, res) => {
  const connector = await connectorsService.update(
    req.params.id,
    parseVersion(req.params.version),
    req.body ?? {},
    req.query as Record<string, unknown>
  );
  res.json(connector);
};

export const deleteConnector: RequestHandler = async (req, res) => {
  const connector = await connectorsService.softDelete(
    req.params.id,
    parseVersion(req.params.version),
    req.body ?? {},
    req.query as Record<string, unknown>
  );
  res.json(connector);
};

export const deleteConnectorFromBody: RequestHandler = async (req, res) => {
  const connector = await connectorsService.softDeleteFromBody(req.body ?? {});
  res.json(connector);
};

export const createConnectorFromVersion: RequestHandler = async (req, res) => {
  const connector = await connectorsService.createFromVersion(
    req.params.id,
    parseVersion(req.params.version),
    req.body ?? {}
  );
  res.status(201).json(connector);
};

export const publishConnector: RequestHandler = async (req, res) => {
  const connector = await connectorsService.requestPublish(
    req.params.id,
    parseVersion(req.params.version),
    req.body ?? {}
  );
  res.status(202).json(connector);
};

const parseVersion = (value: string) => {
  const version = Number(value);
  if (!Number.isInteger(version) || version < 1) {
    throw validationError("version must be a positive integer");
  }
  return version;
};
