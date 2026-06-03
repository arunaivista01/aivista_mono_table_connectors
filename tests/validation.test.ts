import { describe, expect, it } from "vitest";
import { validate_schema, ValidationService } from "../src/services/validation.service";

const validation = new ValidationService();

describe("validation service", () => {
  it("accepts valid connector config", () => {
    expect(() =>
      validation.validateConnectorConfig("service-bus", {
        namespace: "claims.servicebus.windows.net",
        topic: "claims",
        auth: { type: "managed_identity" }
      })
    ).not.toThrow();
  });

  it("rejects unknown connector sub_type", () => {
    expect(() => validation.validateConnectorConfig("unknown", {})).toThrow(/Unknown connector/);
  });

  it("rejects invalid connector config", () => {
    expect(() =>
      validation.validateConnectorConfig("service-bus", {
        namespace: "claims.servicebus.windows.net",
        auth: { type: "managed_identity" }
      })
    ).toThrow(/Config validation failed/);
  });

  it("exposes validate_schema and validates schemas", () => {
    expect(() =>
      validate_schema({ topic: "claims" }, { type: "object", required: ["topic"], properties: { topic: { type: "string" } } })
    ).not.toThrow();
    expect(() => validate_schema({}, { type: "object", required: ["topic"] })).toThrow(/Config validation failed/);
  });

  it("reads sub_type_version from connector.yml", () => {
    expect(validation.getConnectorSubTypeVersion("service-bus")).toBe(1);
  });

  it("enforces empty connector dependencies", () => {
    expect(() => validation.validateConnectorDependenciesEmpty([])).not.toThrow();
    expect(() => validation.validateConnectorDependenciesEmpty([{ id: "x", version: 1 }])).toThrow(
      /dependencies must be \[\]/
    );
  });
});
