import { describe, expect, it } from "vitest";
import { ValidationService } from "../src/services/validation.service";

const validation = new ValidationService();

describe("validation service", () => {
  it("accepts valid agent config", () => {
    expect(() =>
      validation.validateConfig("agent", "idp_agent", {
        schema_ids: ["insurance_claim_schema"],
        model_id: "claude-haiku-4-5"
      })
    ).not.toThrow();
  });

  it("rejects invalid agent config", () => {
    expect(() => validation.validateConfig("agent", "idp_agent", { model_id: "claude-haiku-4-5" })).toThrow(
      /Config validation failed/
    );
  });

  it("rejects invalid connector config", () => {
    expect(() =>
      validation.validateConfig("connector", "service-bus", {
        namespace: "claims.servicebus.windows.net",
        auth: { type: "managed_identity" }
      })
    ).toThrow(/Config validation failed/);
  });

  it("validates workflow config", () => {
    expect(() =>
      validation.validateConfig("workflow", "workflow", {
        nodes: [{ id: "extract", item_id: "idp_agent_a3f9", item_version: 1 }],
        edges: []
      })
    ).not.toThrow();
  });

  it("validates dependency shape", () => {
    expect(() => validation.validateDependenciesShape([{ id: "idp_agent_a3f9", version: 1 }])).not.toThrow();
    expect(() => validation.validateDependenciesShape([{ id: "idp_agent_a3f9", version: "1" }])).toThrow(
      /version must be an integer/
    );
  });
});
