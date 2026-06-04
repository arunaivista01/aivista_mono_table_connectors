import path from "path";
import { describe, expect, it } from "vitest";
import { CatalogService } from "../src/services/catalog.service";

const service = new CatalogService(path.resolve(process.cwd(), "config", "connector.yml"));

describe("catalog YAML files", () => {
  it("loads documented connector entries", () => {
    expect(Object.keys(service.getConnectors())).toEqual(expect.arrayContaining(["service-bus", "mcp", "custom"]));
  });
});
