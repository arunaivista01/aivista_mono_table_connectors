import Ajv2020 from "ajv/dist/2020";
import { CatalogService, catalogService } from "./catalog.service";
import { validationError } from "../types/errors";

const schemaAjv = new Ajv2020({ allErrors: true, strict: false });

export const validate_schema = (config: unknown, schema: Record<string, unknown>) => {
  const validator = schemaAjv.compile(schema as never);

  if (!validator(config)) {
    throw validationError(
      "Config validation failed",
      (validator.errors ?? []).map((error) => ({
        path: error.instancePath || "/",
        message: error.message,
        keyword: error.keyword,
        params: error.params
      }))
    );
  }
};

export class ValidationService {
  constructor(private readonly catalog: CatalogService = catalogService) {}

  validateRegistryCreate(input: Record<string, unknown>) {
    if (!this.nonEmptyString(input.id)) {
      throw validationError("Registry id is required");
    }
    if (!this.nonEmptyString(input.name)) {
      throw validationError("Registry name is required");
    }
  }

  validateConnectorConfig(subType: string, config: unknown) {
    const entry = this.catalog.getConnectorEntry(subType);
    if (!entry) {
      throw validationError(`Unknown connector sub_type: ${subType}`);
    }
    if (!Number.isInteger(entry.version)) {
      throw validationError(`Connector sub_type ${subType} must define an integer version`);
    }
    validate_schema(this.withoutConnectorSimulationKeys(config), entry.config_schema);
  }

  getConnectorSubTypeVersion(subType: string) {
    const entry = this.catalog.getConnectorEntry(subType);
    if (!entry) {
      throw validationError(`Unknown connector sub_type: ${subType}`);
    }
    if (!Number.isInteger(entry.version)) {
      throw validationError(`Connector sub_type ${subType} must define an integer version`);
    }
    return entry.version;
  }

  validateConnectorDependenciesEmpty(dependencies: unknown) {
    if (dependencies === undefined) {
      return;
    }
    if (!Array.isArray(dependencies) || dependencies.length > 0) {
      throw validationError("dependencies must be [] for connectors");
    }
  }

  private nonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
  }

  private withoutConnectorSimulationKeys(config: unknown) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      return config;
    }
    const { simulate_validation_failure: _simulateValidationFailure, ...schemaConfig } = config as Record<
      string,
      unknown
    >;
    return schemaConfig;
  }
}

export const validationService = new ValidationService();
