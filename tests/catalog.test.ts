import path from "path";
import { describe, expect, it } from "vitest";
import { CatalogService } from "../src/services/catalog.service";

const service = new CatalogService(path.resolve(process.cwd(), "config"));

describe("catalog YAML files", () => {
  it("loads documented catalog entries", () => {
    const catalog = service.getCatalog();

    expect(Object.keys(catalog)).toEqual(
      expect.arrayContaining([
        "idp_agent",
        "s3_storage",
        "invoke_model",
        "rule_validator",
        "rule_validator_v2",
        "axco_country_risk"
      ])
    );
  });

  it("loads documented connector entries", () => {
    expect(Object.keys(service.getConnectors())).toEqual(expect.arrayContaining(["service-bus", "mcp", "custom"]));
  });

  it("loads provider mappings", () => {
    const mappings = service.getProviderMappings();

    expect(mappings.aws_bedrock["claude-haiku-4-5"]).toContain("anthropic");
    expect(mappings.azure_foundry["claude-sonnet-4-6"]).toBe("${AZURE_FOUNDRY_SONNET_DEPLOYMENT}");
  });
});
