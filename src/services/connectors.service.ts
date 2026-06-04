import crypto from "crypto";
import { Queryable } from "../db/pool";
import { withTransaction } from "../db/query";
import { ItemEventsRepository, itemEventsRepository } from "../repositories/itemEvents.repository";
import {
  CreateItemRecord,
  ItemUpdateFields,
  ItemsRepository,
  itemsRepository
} from "../repositories/items.repository";
import { RegistriesRepository, registriesRepository } from "../repositories/registries.repository";
import { env } from "../config/env";
import { catalogService } from "./catalog.service";
import { Dependency, Item, ItemStatus } from "../types";
import { conflictError, notFoundError, validationError } from "../types/errors";
import { validationService, ValidationService } from "./validation.service";

const allowedStatuses: ItemStatus[] = ["DRAFT", "PUBLISHING", "PUBLISHED", "ERROR", "DELETED"];

const immutableConnectorFields = [
  "version",
  "sub_type",
  "sub_type_version",
  "status",
  "runtime_ref",
  "status_detail",
  "author",
  "published_by",
  "published_at",
  "created_at",
  "updated_at"
];

export class ConnectorsService {
  constructor(
    private readonly items: ItemsRepository = itemsRepository,
    private readonly registries: RegistriesRepository = registriesRepository,
    private readonly events: ItemEventsRepository = itemEventsRepository,
    private readonly validation: ValidationService = validationService,
    private readonly transaction: <T>(callback: (client: Queryable) => Promise<T>) => Promise<T> = withTransaction
  ) {}

  async createOrUpdate(input: Record<string, unknown>) {
    this.rejectNonConnectorType(input.type);
    this.rejectCallerSubTypeVersion(input);
    this.validation.validateConnectorDependenciesEmpty(input.dependencies);

    const registryId = this.requiredString(input.registry_id, "registry_id is required");
    await this.requireActiveRegistry(registryId);

    if (input.id === undefined || input.id === null || input.id === "") {
      return {
        statusCode: 201,
        body: this.toMutationResponse(await this.createNewConnector(input, registryId))
      };
    }

    const id = this.requiredString(input.id, "id is required");
    const latest = await this.items.findLatestConnectorById(id);
    if (!latest) {
      throw notFoundError(`Connector not found: ${id}`);
    }

    if (latest.status === "PUBLISHING") {
      throw conflictError("Cannot create or update while latest version is PUBLISHING");
    }
    if (latest.status === "DELETED") {
      throw conflictError("Cannot create version from deleted item");
    }

    if (latest.status === "DRAFT" || latest.status === "ERROR") {
      if (latest.registry_id !== registryId) {
        throw conflictError("registry_id does not match latest connector version");
      }
      return {
        statusCode: 200,
        body: this.toMutationResponse(await this.updateExistingDraftOrError(latest, input))
      };
    }

    return {
      statusCode: 201,
      body: this.toMutationResponse(await this.createDraftFromPublishedLatest(latest, input, registryId))
    };
  }

  async list(query: Record<string, unknown>) {
    const registryId = this.requiredString(query.registry_id, "registry_id is required");
    const statuses = this.parseStatuses(query.status);
    const id = typeof query.id === "string" && query.id.trim() ? query.id : undefined;
    const configKey = typeof query.config_key === "string" && query.config_key.trim() ? query.config_key : undefined;
    const statusDetail =
      typeof query.status_detail === "string" && query.status_detail.trim() ? query.status_detail : undefined;

    return this.items.listConnectors({
      registry_id: registryId,
      id,
      statuses,
      config_key: configKey,
      status_detail: statusDetail
    });
  }

  async get(id: string, version: number, query: Record<string, unknown>) {
    const registryId = this.requiredString(query.registry_id, "registry_id is required");
    const connector = await this.items.findConnectorByIdVersion(id, version, registryId);
    if (!connector) {
      throw notFoundError(`Connector not found: ${id}:${version}`);
    }
    return connector;
  }

  async versions(id: string, query: Record<string, unknown>) {
    const registryId = this.requiredString(query.registry_id, "registry_id is required");
    return this.items.listConnectorVersions(id, registryId);
  }

  async update(id: string, version: number, input: Record<string, unknown>, query: Record<string, unknown>) {
    const registryId = this.registryIdFromInputOrQuery(input, query);
    const connector = await this.requireConnector(id, version, registryId);
    this.assertEditable(connector.status, "update");
    this.rejectImmutableFields(input);
    this.validation.validateConnectorDependenciesEmpty(input.dependencies);

    const fields = this.buildUpdateFields(connector, input, true);
    if (!Object.keys(fields).length) {
      return this.toMutationResponse(connector);
    }

    const updated = await this.items.updateDraftFields(id, version, fields);
    if (!updated) {
      throw notFoundError(`Connector not found: ${id}:${version}`);
    }
    return this.toMutationResponse(updated);
  }

  async softDelete(id: string, version: number, input: Record<string, unknown>, query: Record<string, unknown>) {
    const registryId = this.registryIdFromInputOrQuery(input, query);
    const connector = await this.requireConnector(id, version, registryId);
    this.assertEditable(connector.status, "delete");

    const deleted = await this.items.softDelete(id, version);
    if (!deleted) {
      throw notFoundError(`Connector not found: ${id}:${version}`);
    }

    return this.toDeleteResponse(deleted);
  }

  async softDeleteFromBody(input: Record<string, unknown>) {
    const id = this.requiredString(input.id, "id is required");
    const version = this.requiredVersion(input.version);
    return this.softDelete(id, version, input, {});
  }

  async createFromVersion(id: string, version: number, input: Record<string, unknown>) {
    const registryId = this.requiredString(input.registry_id, "registry_id is required");
    await this.requireActiveRegistry(registryId);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await this.transaction(async (client) => {
          const source = await this.items.findByIdVersion(id, version, client);
          if (!source || source.type !== "connector") {
            throw notFoundError(`Connector not found: ${id}:${version}`);
          }
          if (source.status !== "PUBLISHED") {
            throw conflictError("Create-from-version requires a PUBLISHED connector source");
          }

          const newVersion = (await this.items.getMaxVersion(id, client)) + 1;
          const author = typeof input.author === "string" && input.author.trim() ? input.author : env.defaultActor;
          const created = await this.items.create(
            this.buildCreateRecord({
              id,
              version: newVersion,
              registryId,
              name: source.name,
              description: source.description,
              subType: source.sub_type,
              subTypeVersion: source.sub_type_version,
              config: source.config,
              status: "DRAFT",
              author
            }),
            client
          );
          return this.toMutationResponse(created);
        });
      } catch (error) {
        if (!this.isUniqueViolation(error) || attempt === 1) {
          throw error;
        }
      }
    }

    throw conflictError("Unable to create a new connector version due to a concurrent write");
  }

  async requestPublish(id: string, version: number, input: Record<string, unknown>) {
    const registryId = this.requiredString(input.registry_id, "registry_id is required");
    const connector = await this.requireConnector(id, version, registryId);

    if (connector.status !== "DRAFT" && connector.status !== "ERROR") {
      throw conflictError("Only DRAFT or ERROR connectors can be published", { status: connector.status });
    }

    this.validation.validateConnectorConfig(connector.sub_type, connector.config);
    this.ensureStoredDependenciesEmpty(connector.dependencies);
    this.readConnectorPublishHandler(connector.sub_type);

    const publishing = await this.items.setPublishing(id, version);
    if (!publishing) {
      throw notFoundError(`Connector not found: ${id}:${version}`);
    }

    const userId = typeof input.user_id === "string" && input.user_id.trim() ? input.user_id : env.defaultActor;
    setImmediate(() => {
      this.processPublish(id, version, userId).catch((error) => {
        console.error("Connector publish simulation failed unexpectedly", error);
      });
    });

    return this.toMutationResponse(publishing);
  }

  async processPublish(id: string, version: number, userId = env.defaultActor) {
    const connector = await this.items.findByIdVersion(id, version);
    if (!connector || connector.type !== "connector") {
      throw notFoundError(`Connector not found: ${id}:${version}`);
    }

    try {
      this.validation.validateConnectorConfig(connector.sub_type, connector.config);
      this.ensureStoredDependenciesEmpty(connector.dependencies);
      this.readConnectorPublishHandler(connector.sub_type);

      if (connector.config?.simulate_validation_failure === true) {
        throw validationError("Connector validation failed: simulated validation failure");
      }

      await this.items.markPublished(id, version, userId, null);
      await this.events.create({
        item_id: id,
        item_version: version,
        user_id: userId,
        type: "publish_succeeded",
        message: "Connector published successfully"
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Connector validation failed";
      await this.items.markError(id, version, message);
      await this.events.create({
        item_id: id,
        item_version: version,
        user_id: userId,
        type: "publish_failed",
        message
      });
    }
  }

  private async createNewConnector(input: Record<string, unknown>, registryId: string) {
    const subType = this.requiredString(input.sub_type, "sub_type is required");
    const config = this.requiredObject(input.config, "config is required");
    const subTypeVersion = this.validation.getConnectorSubTypeVersion(subType);
    this.validation.validateConnectorConfig(subType, config);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.items.create(
          this.buildCreateRecord({
            id: this.generateConnectorId(subType),
            version: 1,
            registryId,
            name: this.requiredString(input.name, "name is required"),
            description: typeof input.description === "string" ? input.description : null,
            subType,
            subTypeVersion,
            config,
            status: "DRAFT",
            author: typeof input.author === "string" && input.author.trim() ? input.author : env.defaultActor
          })
        );
      } catch (error) {
        if (!this.isUniqueViolation(error) || attempt === 2) {
          throw error;
        }
      }
    }

    throw conflictError("Unable to generate a unique connector id");
  }

  private async updateExistingDraftOrError(connector: Item, input: Record<string, unknown>) {
    if (input.sub_type !== undefined && input.sub_type !== connector.sub_type) {
      throw validationError("sub_type is immutable for connectors");
    }

    const fields = this.buildUpdateFields(connector, input, true);
    if (!Object.keys(fields).length) {
      return connector;
    }

    const updated = await this.items.updateDraftFields(connector.id, connector.version, fields);
    if (!updated) {
      throw notFoundError(`Connector not found: ${connector.id}:${connector.version}`);
    }
    return updated;
  }

  private async createDraftFromPublishedLatest(connector: Item, input: Record<string, unknown>, registryId: string) {
    if (input.sub_type !== undefined && input.sub_type !== connector.sub_type) {
      throw validationError("sub_type cannot change when creating a new connector version");
    }

    const config =
      input.config === undefined ? connector.config : this.requiredObject(input.config, "config must be an object");
    this.validation.validateConnectorConfig(connector.sub_type, config);

    const created = await this.items.create(
      this.buildCreateRecord({
        id: connector.id,
        version: (await this.items.getMaxVersion(connector.id)) + 1,
        registryId,
        name: typeof input.name === "string" && input.name.trim() ? input.name : connector.name,
        description:
          input.description === undefined
            ? connector.description
            : input.description === null
              ? null
              : this.requiredString(input.description, "description must be a string"),
        subType: connector.sub_type,
        subTypeVersion: connector.sub_type_version,
        config,
        status: "DRAFT",
        author: typeof input.author === "string" && input.author.trim() ? input.author : env.defaultActor
      })
    );

    return created;
  }

  private buildUpdateFields(connector: Item, input: Record<string, unknown>, mergeConfig: boolean) {
    const fields: ItemUpdateFields = {};

    if (input.name !== undefined) {
      fields.name = this.requiredString(input.name, "name must be a non-empty string");
    }
    if (input.description !== undefined) {
      fields.description =
        input.description === null ? null : this.requiredString(input.description, "description must be a string");
    }
    if (input.config !== undefined) {
      const sentConfig = this.requiredObject(input.config, "config must be an object");
      fields.config = mergeConfig ? { ...connector.config, ...sentConfig } : sentConfig;
      this.validation.validateConnectorConfig(connector.sub_type, fields.config);
    }

    return fields;
  }

  private buildCreateRecord(input: {
    id: string;
    version: number;
    registryId: string;
    name: string;
    description: string | null;
    subType: string;
    subTypeVersion: number;
    config: Record<string, unknown>;
    status: ItemStatus;
    author: string;
  }): CreateItemRecord {
    return {
      id: input.id,
      version: input.version,
      name: input.name,
      description: input.description,
      type: "connector",
      sub_type: input.subType,
      registry_id: input.registryId,
      sub_type_version: input.subTypeVersion,
      status: input.status,
      config: input.config,
      dependencies: [] as Dependency[],
      runtime_ref: null,
      status_detail: null,
      author: input.author,
      published_by: null,
      published_at: null
    };
  }

  private async requireConnector(id: string, version: number, registryId: string) {
    const connector = await this.items.findConnectorByIdVersion(id, version, registryId);
    if (!connector) {
      throw notFoundError(`Connector not found: ${id}:${version}`);
    }
    return connector;
  }

  private async requireActiveRegistry(registryId: string) {
    const registry = await this.registries.findActiveById(registryId);
    if (!registry || registry.status !== "ACTIVE") {
      throw validationError(`Registry must exist and be ACTIVE: ${registryId}`);
    }
    return registry;
  }

  private assertEditable(status: ItemStatus, action: "update" | "delete") {
    if (status !== "DRAFT" && status !== "ERROR") {
      throw conflictError(`Only DRAFT or ERROR connectors can be ${action}d`, { status });
    }
  }

  private rejectNonConnectorType(type: unknown) {
    if (type !== undefined && type !== "connector") {
      throw validationError("Connector APIs only accept type = connector");
    }
  }

  private rejectCallerSubTypeVersion(input: Record<string, unknown>) {
    if (input.sub_type_version !== undefined) {
      throw validationError("sub_type_version is read from the configured connector catalog and must not be provided");
    }
  }

  private rejectImmutableFields(input: Record<string, unknown>) {
    this.rejectNonConnectorType(input.type);
    this.rejectCallerSubTypeVersion(input);

    if (input.id !== undefined) {
      throw validationError("id is immutable");
    }

    const invalidFields = immutableConnectorFields.filter((field) => input[field] !== undefined);
    if (invalidFields.length) {
      throw validationError("Immutable fields cannot be updated", { fields: invalidFields });
    }
  }

  private ensureStoredDependenciesEmpty(dependencies: unknown) {
    if (!Array.isArray(dependencies) || dependencies.length > 0) {
      throw validationError("dependencies must be [] for connectors");
    }
  }

  private registryIdFromInputOrQuery(input: Record<string, unknown>, query: Record<string, unknown>) {
    const registryId = input.registry_id ?? query.registry_id;
    return this.requiredString(registryId, "registry_id is required");
  }

  private parseStatuses(value: unknown): ItemStatus[] | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value !== "string" || !value.trim()) {
      throw validationError("status must be a comma-separated list");
    }

    const statuses = value.split(",").map((status) => status.trim()) as ItemStatus[];
    for (const status of statuses) {
      if (!allowedStatuses.includes(status)) {
        throw validationError(`Unsupported status: ${status}`);
      }
    }
    return statuses;
  }

  private readConnectorPublishHandler(subType: string) {
    const entry = catalogService.getConnectorEntry(subType);
    const provider = env.activeProvider.startsWith("azure")
      ? "azure"
      : env.activeProvider.startsWith("gcp")
        ? "gcp"
        : "aws";
    return entry?.publish_handler?.[provider] ?? null;
  }

  private generateConnectorId(subType: string) {
    const prefix = subType.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
    return `${prefix}_${crypto.randomBytes(2).toString("hex")}`;
  }

  private requiredString(value: unknown, message: string) {
    if (typeof value !== "string" || !value.trim()) {
      throw validationError(message);
    }
    return value;
  }

  private requiredVersion(value: unknown) {
    const version = Number(value);
    if (!Number.isInteger(version) || version < 1) {
      throw validationError("version must be a positive integer");
    }
    return version;
  }

  private requiredObject(value: unknown, message: string) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw validationError(message);
    }
    return value as Record<string, unknown>;
  }

  private toMutationResponse(item: Item) {
    return {
      id: item.id,
      version: item.version,
      registry_id: item.registry_id,
      status: item.status,
      sub_type: item.sub_type,
      sub_type_version: item.sub_type_version
    };
  }

  private toDeleteResponse(item: Item) {
    return {
      ...this.toMutationResponse(item),
      message: "Deleted"
    };
  }

  private isUniqueViolation(error: unknown) {
    return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
  }
}

export const connectorsService = new ConnectorsService();
