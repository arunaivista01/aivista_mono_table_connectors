import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import { CatalogMap, ConnectorMap, ProviderModelMappings } from "../types";
import { notFoundError } from "../types/errors";

export class CatalogService {
  private readonly configDir: string;
  private catalog: CatalogMap;
  private connectors: ConnectorMap;
  private providerMappings: ProviderModelMappings;

  constructor(configDir = path.resolve(process.cwd(), "config")) {
    this.configDir = configDir;
    this.catalog = this.loadYaml<CatalogMap>("catalog.yml");
    this.connectors = this.loadYaml<ConnectorMap>("connector.yml");
    this.providerMappings = this.loadYaml<ProviderModelMappings>("provider_model_mappings.yml");
  }

  getCatalog() {
    return this.catalog;
  }

  getConnectors() {
    return this.connectors;
  }

  getProviderMappings(provider?: string) {
    if (!provider) {
      return this.providerMappings;
    }

    const mapping = this.providerMappings[provider];
    if (!mapping) {
      throw notFoundError(`Provider mapping not found: ${provider}`);
    }

    return { [provider]: mapping };
  }

  getCatalogEntry(subType: string) {
    return this.catalog[subType];
  }

  getConnectorEntry(subType: string) {
    return this.connectors[subType];
  }

  assertLoaded() {
    const requiredCatalogEntries = [
      "idp_agent",
      "s3_storage",
      "invoke_model",
      "rule_validator",
      "rule_validator_v2",
      "axco_country_risk"
    ];
    const requiredConnectors = ["service-bus", "mcp", "custom"];

    for (const key of requiredCatalogEntries) {
      if (!this.catalog[key]) {
        throw new Error(`Missing catalog.yml entry: ${key}`);
      }
    }

    for (const key of requiredConnectors) {
      if (!this.connectors[key]) {
        throw new Error(`Missing connector.yml entry: ${key}`);
      }
    }

    if (!this.providerMappings.aws_bedrock || !this.providerMappings.azure_foundry) {
      throw new Error("provider_model_mappings.yml must include aws_bedrock and azure_foundry");
    }
  }

  private loadYaml<T>(fileName: string): T {
    const filePath = path.join(this.configDir, fileName);
    const raw = fs.readFileSync(filePath, "utf8");
    return yaml.load(raw) as T;
  }
}

export const catalogService = new CatalogService();
