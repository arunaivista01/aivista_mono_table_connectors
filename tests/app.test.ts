import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const app = createApp();

describe("http endpoints without database access", () => {
  it("returns a root endpoint with useful links", async () => {
    const response = await request(app).get("/").expect(200);

    expect(response.body.status).toBe("ok");
    expect(response.body.links.health).toBe("/health");
    expect(response.body.links.swagger_ui).toBe("/api-docs");
  });

  it("returns health ok", async () => {
    const response = await request(app).get("/health").expect(200);

    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns catalog agents", async () => {
    const response = await request(app).get("/api/catalog/agents").expect(200);

    expect(response.body.data.idp_agent.name).toBe("IDP Agent");
  });

  it("returns catalog connectors", async () => {
    const response = await request(app).get("/api/catalog/connectors").expect(200);

    expect(response.body.data["service-bus"].name).toBe("Azure Service Bus");
  });

  it("returns a single provider mapping", async () => {
    const response = await request(app).get("/api/catalog/provider-models?provider=aws_bedrock").expect(200);

    expect(Object.keys(response.body.data)).toEqual(["aws_bedrock"]);
  });

  it("returns OpenAPI JSON", async () => {
    const response = await request(app).get("/openapi.json").expect(200);

    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.paths["/api/items"]).toBeDefined();
  });

  it("serves Swagger UI", async () => {
    const response = await request(app).get("/api-docs").expect(200);

    expect(response.text).toContain("SwaggerUIBundle");
    expect(response.text).toContain("/openapi.json");
  });
});
