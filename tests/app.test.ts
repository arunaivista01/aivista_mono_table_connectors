import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const app = createApp();

describe("http endpoints without database access", () => {
  it("returns 404 for root because no API landing route is exposed", async () => {
    await request(app).get("/").expect(404);
  });

  it("returns health ok", async () => {
    const response = await request(app).get("/health").expect(200);

    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns 404 for inactive catalog agents", async () => {
    await request(app).get("/api/catalog/agents").expect(404);
  });

  it("returns catalog connectors", async () => {
    const response = await request(app).get("/api/catalog/connectors").expect(200);

    expect(response.body.data["service-bus"].name).toBe("Azure Service Bus");
  });

  it("returns 404 for inactive provider model mappings", async () => {
    await request(app).get("/api/catalog/provider-models?provider=aws_bedrock").expect(404);
  });

  it("returns OpenAPI JSON", async () => {
    const response = await request(app).get("/openapi.json").expect(200);

    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.paths["/api/connectors"]).toBeDefined();
    expect(response.body.paths["/"]).toBeUndefined();
    expect(response.body.paths["/api/items"]).toBeUndefined();
    expect(response.body.paths["/api/catalog/agents"]).toBeUndefined();
    expect(response.body.paths["/api/catalog/provider-models"]).toBeUndefined();
  });

  it("serves Swagger UI", async () => {
    const response = await request(app).get("/api-docs").expect(200);

    expect(response.text).toContain("SwaggerUIBundle");
    expect(response.text).toContain("/openapi.json");
  });
});
