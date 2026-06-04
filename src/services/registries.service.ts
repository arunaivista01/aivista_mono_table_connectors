import {
  CreateRegistryRecord,
  RegistriesRepository,
  registriesRepository
} from "../repositories/registries.repository";
import { env } from "../config/env";
import { conflictError, notFoundError } from "../types/errors";
import { validationService, ValidationService } from "./validation.service";

export class RegistriesService {
  constructor(
    private readonly registries: RegistriesRepository = registriesRepository,
    private readonly validation: ValidationService = validationService
  ) {}

  async create(input: Record<string, unknown>) {
    this.validation.validateRegistryCreate(input);

    const record: CreateRegistryRecord = {
      id: String(input.id),
      name: String(input.name),
      author: typeof input.author === "string" && input.author.trim() ? input.author : env.defaultActor
    };

    try {
      return await this.registries.create(record);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw conflictError(`Registry already exists: ${record.id}`);
      }
      throw error;
    }
  }

  async list(query: Record<string, unknown>) {
    return this.registries.list(query.include_deleted === "true");
  }

  async get(id: string) {
    const registry = await this.registries.findById(id);
    if (!registry) {
      throw notFoundError(`Registry not found: ${id}`);
    }
    return registry;
  }

  async softDelete(id: string) {
    const existing = await this.registries.findById(id);
    if (!existing) {
      throw notFoundError(`Registry not found: ${id}`);
    }

    const blockingConnector = await this.registries.findBlockingConnector(id);
    if (blockingConnector) {
      throw conflictError("Registry cannot be deleted while it owns active connector items", {
        blocking_connector: blockingConnector
      });
    }

    const deleted = await this.registries.softDelete(id);
    if (!deleted) {
      throw notFoundError(`Registry not found: ${id}`);
    }
    return deleted;
  }

  private isUniqueViolation(error: unknown) {
    return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
  }
}

export const registriesService = new RegistriesService();
