import { ItemEventsRepository, itemEventsRepository } from "../repositories/itemEvents.repository";
import { ItemsRepository, itemsRepository } from "../repositories/items.repository";
import { conflictError, notFoundError } from "../types/errors";
import { validationService, ValidationService } from "./validation.service";

export class PublishService {
  constructor(
    private readonly items: ItemsRepository = itemsRepository,
    private readonly events: ItemEventsRepository = itemEventsRepository,
    private readonly validation: ValidationService = validationService
  ) {}

  async requestPublish(id: string, version: number, input: Record<string, unknown>) {
    const userId = typeof input.user_id === "string" && input.user_id.trim() ? input.user_id : "beta_user";
    const item = await this.items.findByIdVersion(id, version);

    if (!item) {
      throw notFoundError(`Item not found: ${id}:${version}`);
    }
    if (item.status !== "DRAFT" && item.status !== "ERROR") {
      throw conflictError("Only DRAFT or ERROR items can be published", { status: item.status });
    }

    const publishing = await this.items.setPublishing(id, version);
    setImmediate(() => {
      this.processPublish(id, version, userId).catch((error) => {
        console.error("Publish simulation failed unexpectedly", error);
      });
    });

    return publishing;
  }

  async processPublish(id: string, version: number, userId: string) {
    const item = await this.items.findByIdVersion(id, version);
    if (!item) {
      throw notFoundError(`Item not found: ${id}:${version}`);
    }

    try {
      this.validation.validateSubTypeVersion(item.type, item.sub_type, item.sub_type_version);
      this.validation.validateConfig(item.type, item.sub_type, item.config);
      await this.validation.validatePublishDependencies(item, (dependencyId, dependencyVersion) =>
        this.items.findByIdVersion(dependencyId, dependencyVersion)
      );

      const runtimeRef = this.resolveRuntimeRef(item.type, item.runtime_ref, id, version);
      await this.items.markPublished(id, version, userId, runtimeRef);
      await this.events.create({
        item_id: id,
        item_version: version,
        user_id: userId,
        type: "publish_succeeded",
        message: `${item.name} published successfully.`
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Publish validation failed";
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

  private resolveRuntimeRef(type: string, existingRuntimeRef: string | null, id: string, version: number) {
    if (type === "agent") {
      return existingRuntimeRef ?? `fake://runtime/${id}/${version}`;
    }
    if (type === "workflow") {
      return existingRuntimeRef ?? `fake://workflow/${id}/${version}`;
    }
    return null;
  }
}

export const publishService = new PublishService();
