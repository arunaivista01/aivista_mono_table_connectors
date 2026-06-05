from __future__ import annotations

import pytest

from app.middleware.error_handler import AppError
from tests.conftest import SERVICE_BUS_CONFIG, make_connector


async def test_create_connector_generates_id_and_resolves_catalog_version(service_scope) -> None:
    services, items, *_ = service_scope

    status_code, body = await services.connectors.create_or_update(
        {
            "registry_id": "reg_default",
            "name": "Claims Service Bus",
            "sub_type": "service-bus",
            "config": SERVICE_BUS_CONFIG,
        }
    )

    assert status_code == 201
    assert body["version"] == 1
    assert body["status"] == "DRAFT"
    assert body["sub_type_version"] == 1
    assert body["id"].startswith("service_bus_")
    assert items.items[0].dependencies == []


async def test_create_rejects_invalid_connector_inputs(service_scope) -> None:
    services, *_ = service_scope

    with pytest.raises(AppError, match="registry_id is required"):
        await services.connectors.create_or_update({"name": "Bad"})

    with pytest.raises(AppError, match="type = connector"):
        await services.connectors.create_or_update(
            {
                "registry_id": "reg_default",
                "name": "Bad",
                "type": "agent",
                "sub_type": "service-bus",
                "config": SERVICE_BUS_CONFIG,
            }
        )

    with pytest.raises(AppError, match="sub_type_version"):
        await services.connectors.create_or_update(
            {
                "registry_id": "reg_default",
                "name": "Bad",
                "sub_type": "service-bus",
                "sub_type_version": 1,
                "config": SERVICE_BUS_CONFIG,
            }
        )

    with pytest.raises(AppError, match="Unknown connector"):
        await services.connectors.create_or_update(
            {"registry_id": "reg_default", "name": "Bad", "sub_type": "missing", "config": {}}
        )

    with pytest.raises(AppError, match="Config validation failed"):
        await services.connectors.create_or_update(
            {"registry_id": "reg_default", "name": "Bad", "sub_type": "service-bus", "config": {"namespace": "claims"}}
        )

    with pytest.raises(AppError, match=r"dependencies must be \[\]"):
        await services.connectors.create_or_update(
            {
                "registry_id": "reg_default",
                "name": "Bad",
                "sub_type": "service-bus",
                "config": SERVICE_BUS_CONFIG,
                "dependencies": [{"id": "x"}],
            }
        )


async def test_existing_id_lifecycle_rules(service_scope) -> None:
    services, items, *_ = service_scope
    items.items.append(make_connector())

    status_code, updated = await services.connectors.create_or_update(
        {"id": "service_bus_a3f9", "registry_id": "reg_default", "name": "Updated", "config": {"topic": "patched"}}
    )
    assert status_code == 200
    assert updated["version"] == 1
    assert items.items[0].name == "Updated"
    assert items.items[0].config["topic"] == "patched"

    items.items[0] = items.items[0].model_copy(update={"status": "PUBLISHED"})
    status_code, created = await services.connectors.create_or_update(
        {"id": "service_bus_a3f9", "registry_id": "reg_default", "config": SERVICE_BUS_CONFIG}
    )
    assert status_code == 201
    assert created["version"] == 2

    scope = service_scope
    services = scope[0]
    scope[1].items[:] = [make_connector(status="PUBLISHING")]
    with pytest.raises(AppError, match="PUBLISHING"):
        await services.connectors.create_or_update({"id": "service_bus_a3f9", "registry_id": "reg_default"})

    scope[1].items[:] = [make_connector(status="DELETED")]
    with pytest.raises(AppError, match="deleted"):
        await services.connectors.create_or_update({"id": "service_bus_a3f9", "registry_id": "reg_default"})


async def test_list_get_patch_delete_and_create_from_version(service_scope) -> None:
    services, items, *_ = service_scope
    items.items.extend(
        [
            make_connector(status_detail="connection ok"),
            make_connector(
                id="mcp_b2c3",
                sub_type="mcp",
                config={"transport": "http", "url": "https://mcp.example"},
                status="PUBLISHED",
            ),
            make_connector(id="other_c1", registry_id="reg_other"),
        ]
    )

    with pytest.raises(AppError, match="registry_id is required"):
        await services.connectors.list({})
    assert len(await services.connectors.list({"registry_id": "reg_default"})) == 2
    assert len(await services.connectors.list({"registry_id": "reg_default", "status": "DRAFT,PUBLISHED"})) == 2
    assert len(await services.connectors.list({"registry_id": "reg_default", "config_key": "namespace"})) == 1
    assert len(await services.connectors.list({"registry_id": "reg_default", "status_detail": "connection"})) == 1

    got = await services.connectors.get("service_bus_a3f9", 1, {"registry_id": "reg_default"})
    assert got.id == "service_bus_a3f9"
    assert len(await services.connectors.versions("service_bus_a3f9", {"registry_id": "reg_default"})) == 1

    patched = await services.connectors.update(
        "service_bus_a3f9",
        1,
        {"registry_id": "reg_default", "config": {"topic": "patched"}},
        {},
    )
    assert patched["status"] == "DRAFT"
    assert items.items[0].config["namespace"] == SERVICE_BUS_CONFIG["namespace"]
    assert items.items[0].config["topic"] == "patched"

    deleted = await services.connectors.soft_delete("service_bus_a3f9", 1, {}, {"registry_id": "reg_default"})
    assert deleted["message"] == "Deleted"

    created = await services.connectors.create_from_version("mcp_b2c3", 1, {"registry_id": "reg_default"})
    assert created["version"] == 2
    assert created["status"] == "DRAFT"


async def test_publish_success_and_failure_create_events(service_scope) -> None:
    services, items, _, events = service_scope
    items.items.append(make_connector())

    response, user_id = await services.connectors.request_publish(
        "service_bus_a3f9",
        1,
        {"registry_id": "reg_default"},
    )
    assert response["status"] == "PUBLISHING"
    await services.connectors.process_publish("service_bus_a3f9", 1, user_id)
    assert items.items[0].status == "PUBLISHED"
    assert items.items[0].runtime_ref is None
    assert events.events[0].event_type == "publish_succeeded"

    items.items[:] = [make_connector(config={**SERVICE_BUS_CONFIG, "simulate_validation_failure": True})]
    events.events.clear()
    await services.connectors.process_publish("service_bus_a3f9", 1, "beta_user")
    assert items.items[0].status == "ERROR"
    assert "Connector validation failed" in items.items[0].status_detail
    assert events.events[0].event_type == "publish_failed"
