from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import SERVICE_BUS_CONFIG


def test_health_docs_openapi_catalog_and_removed_routes(test_app) -> None:
    client = TestClient(test_app)

    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/api-docs").status_code == 200

    openapi = client.get("/openapi.json").json()
    paths = openapi["paths"]
    assert "/api/connectors" in paths
    assert "/api/connectors/{id}/{version}/publish" in paths
    assert "/" not in paths
    assert "/api/catalog/agents" not in paths
    assert "/api/catalog/provider-models" not in paths
    assert "/api/items" not in paths
    assert openapi["servers"] == [
        {"url": "/", "description": "Current Swagger UI host"},
        {"url": "http://testserver", "description": "Configured public base URL"},
    ]

    catalog = client.get("/api/catalog/connectors").json()["data"]
    assert {"service-bus", "mcp", "custom"}.issubset(catalog.keys())

    assert client.get("/").status_code == 404
    assert client.get("/api/catalog/agents").status_code == 404
    assert client.get("/api/catalog/provider-models").status_code == 404
    assert client.get("/api/items").status_code == 404


def test_registry_connector_publish_and_events_http_flow(test_app) -> None:
    client = TestClient(test_app)

    created_registry = client.post("/api/registries", json={"id": "reg_flow", "name": "Flow Registry"}).json()["data"]
    assert created_registry["author"] == "beta_user"

    connector_response = client.post(
        "/api/connectors",
        json={
            "registry_id": "reg_flow",
            "name": "Claims Service Bus",
            "sub_type": "service-bus",
            "config": SERVICE_BUS_CONFIG,
        },
    )
    assert connector_response.status_code == 201
    connector = connector_response.json()["data"]
    assert connector["status"] == "DRAFT"
    assert connector["sub_type_version"] == 1

    publish_response = client.post(
        f"/api/connectors/{connector['id']}/{connector['version']}/publish",
        json={"registry_id": "reg_flow"},
    )
    assert publish_response.status_code == 202
    assert publish_response.json()["data"]["status"] == "PUBLISHING"

    fetched = client.get(
        f"/api/connectors/{connector['id']}/{connector['version']}?registry_id=reg_flow"
    ).json()["data"]
    assert fetched["runtime_ref"] is None
    assert fetched["status"] == "PUBLISHED"

    events = client.get("/api/item-events").json()["data"]
    assert len(events) == 1
    assert events[0]["event_type"] == "publish_succeeded"

    marked = client.patch(f"/api/item-events/{events[0]['id']}").json()["data"]
    assert marked["read"] is True


def test_http_validation_errors_are_normalized(test_app) -> None:
    client = TestClient(test_app)

    response = client.post(
        "/api/connectors",
        json={
            "registry_id": "reg_default",
            "name": "Bad",
            "sub_type": "service-bus",
            "sub_type_version": 1,
            "config": SERVICE_BUS_CONFIG,
        },
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
