import Ajv2020, { ErrorObject, ValidateFunction } from "ajv/dist/2020";
import { CatalogService, catalogService } from "./catalog.service";
import { Dependency, Item, ItemType, Registry } from "../types";
import { validationError } from "../types/errors";

const workflowConfigSchema = {
  type: "object",
  properties: {
    nodes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          item_id: { type: "string" },
          item_version: { type: "integer" }
        },
        required: ["id", "item_id", "item_version"],
        unevaluatedProperties: false
      }
    },
    edges: {
      type: "array",
      items: {
        type: "object",
        properties: {
          from: { type: "string" },
          to: { type: "string" }
        },
        required: ["from", "to"],
        unevaluatedProperties: false
      }
    }
  },
  required: ["nodes", "edges"],
  unevaluatedProperties: false
};

export class ValidationService {
  private readonly ajv = new Ajv2020({ allErrors: true, strict: false });
  private readonly validatorCache = new Map<string, ValidateFunction>();

  constructor(private readonly catalog: CatalogService = catalogService) {}

  validateRegistryCreate(input: Record<string, unknown>) {
    if (!this.nonEmptyString(input.id)) {
      throw validationError("Registry id is required");
    }
    if (!this.nonEmptyString(input.name)) {
      throw validationError("Registry name is required");
    }
  }

  validateActiveRegistry(registry: Registry | null, registryId: string): Registry {
    if (!registry || registry.status !== "ACTIVE") {
      throw validationError(`Registry must exist and be ACTIVE: ${registryId}`);
    }

    return registry;
  }

  validateItemType(type: unknown): asserts type is ItemType {
    if (type !== "workflow" && type !== "agent" && type !== "connector") {
      throw validationError("Item type must be one of workflow, agent, connector");
    }
  }

  validateConfig(type: ItemType, subType: string, config: unknown) {
    if (type === "workflow") {
      if (subType !== "workflow") {
        throw validationError("Workflow items must use sub_type workflow");
      }
      this.validateAgainstSchema("workflow", workflowConfigSchema, config);
      return;
    }

    if (type === "agent") {
      const entry = this.catalog.getCatalogEntry(subType);
      if (!entry || (entry.category !== "agent" && entry.category !== "tool")) {
        throw validationError(`Unknown agent/tool sub_type: ${subType}`);
      }
      this.validateAgainstSchema(`catalog:${subType}`, entry.config_schema, config);
      return;
    }

    const entry = this.catalog.getConnectorEntry(subType);
    if (!entry) {
      throw validationError(`Unknown connector sub_type: ${subType}`);
    }
    this.validateAgainstSchema(`connector:${subType}`, entry.config_schema, config);
  }

  validateSubTypeVersion(type: ItemType, subType: string, subTypeVersion: number) {
    const expected = this.getSubTypeVersion(type, subType);
    if (subTypeVersion !== expected) {
      throw validationError(`sub_type_version must be ${expected} for ${type}:${subType}`);
    }
  }

  getSubTypeVersion(type: ItemType, subType: string) {
    if (type === "workflow") {
      if (subType !== "workflow") {
        throw validationError("Workflow items must use sub_type workflow");
      }
      return 1;
    }

    if (type === "agent") {
      const entry = this.catalog.getCatalogEntry(subType);
      if (!entry) {
        throw validationError(`Unknown agent/tool sub_type: ${subType}`);
      }
      return entry.version;
    }

    const entry = this.catalog.getConnectorEntry(subType);
    if (!entry) {
      throw validationError(`Unknown connector sub_type: ${subType}`);
    }
    return entry.version;
  }

  validateDependenciesShape(dependencies: unknown): asserts dependencies is Dependency[] {
    if (!Array.isArray(dependencies)) {
      throw validationError("dependencies must be an array");
    }

    for (const dependency of dependencies) {
      if (!dependency || typeof dependency !== "object") {
        throw validationError("Each dependency must be an object");
      }

      const candidate = dependency as Partial<Dependency>;
      if (!this.nonEmptyString(candidate.id)) {
        throw validationError("Each dependency must include id");
      }
      if (!Number.isInteger(candidate.version)) {
        throw validationError("Each dependency version must be an integer");
      }
    }
  }

  async validatePublishDependencies(
    item: Item,
    findDependency: (id: string, version: number) => Promise<Item | null>
  ) {
    this.validateDependenciesShape(item.dependencies);

    for (const dependency of item.dependencies) {
      const found = await findDependency(dependency.id, dependency.version);

      if (!found) {
        throw validationError(`Dependency does not exist: ${dependency.id}:${dependency.version}`);
      }
      if (found.status !== "PUBLISHED") {
        throw validationError(`Dependency must be PUBLISHED: ${dependency.id}:${dependency.version}`);
      }
    }
  }

  private validateAgainstSchema(cacheKey: string, schema: Record<string, unknown>, data: unknown) {
    let validator = this.validatorCache.get(cacheKey);
    if (!validator) {
      validator = this.ajv.compile(schema as never);
      this.validatorCache.set(cacheKey, validator);
    }

    if (!validator(data)) {
      throw validationError("Config validation failed", this.formatErrors(validator.errors ?? []));
    }
  }

  private formatErrors(errors: ErrorObject[]) {
    return errors.map((error) => ({
      path: error.instancePath || "/",
      message: error.message,
      keyword: error.keyword,
      params: error.params
    }));
  }

  private nonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
  }
}

export const validationService = new ValidationService();
