import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import { ConnectorMap } from "../types";

export class CatalogService {
  private readonly configDir: string;
  private connectors: ConnectorMap;

  constructor(configDir = path.resolve(process.cwd(), "config")) {
    this.configDir = configDir;
    this.connectors = this.loadYaml<ConnectorMap>("connector.yml");
  }

  getConnectors() {
    return this.connectors;
  }

  getConnectorEntry(subType: string) {
    return this.connectors[subType];
  }

  assertLoaded() {
    const requiredConnectors = ["service-bus", "mcp", "custom"];

    for (const key of requiredConnectors) {
      if (!this.connectors[key]) {
        throw new Error(`Missing connector.yml entry: ${key}`);
      }
    }
  }

  private loadYaml<T>(fileName: string): T {
    const filePath = path.join(this.configDir, fileName);
    const raw = fs.readFileSync(filePath, "utf8");
    return yaml.load(raw) as T;
  }
}

export const catalogService = new CatalogService();
