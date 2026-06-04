import fs from "fs";
import yaml from "js-yaml";
import { env } from "../config/env";
import { ConnectorMap } from "../types";

export class CatalogService {
  private readonly connectorCatalogPath: string;
  private connectors: ConnectorMap;

  constructor(connectorCatalogPath = env.connectorCatalogPath) {
    this.connectorCatalogPath = connectorCatalogPath;
    this.connectors = this.loadYaml<ConnectorMap>(this.connectorCatalogPath);
  }

  getConnectors() {
    return this.connectors;
  }

  getConnectorEntry(subType: string) {
    return this.connectors[subType];
  }

  assertLoaded() {
    for (const key of env.requiredConnectorSubtypes) {
      if (!this.connectors[key]) {
        throw new Error(`Missing connector catalog entry: ${key}`);
      }
    }
  }

  private loadYaml<T>(filePath: string): T {
    const raw = fs.readFileSync(filePath, "utf8");
    return yaml.load(raw) as T;
  }
}

export const catalogService = new CatalogService();
