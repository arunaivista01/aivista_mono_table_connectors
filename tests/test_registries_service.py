from __future__ import annotations

import pytest

from app.middleware.error_handler import AppError
from tests.conftest import make_connector


async def test_registry_create_list_get_and_duplicate(service_scope) -> None:
    services, *_ = service_scope

    created = await services.registries.create({"id": "reg_ops", "name": "Ops"})
    assert created.author == "beta_user"

    registries = await services.registries.list()
    assert [registry.id for registry in registries] == ["reg_default", "reg_ops"]

    fetched = await services.registries.get("reg_ops")
    assert fetched.name == "Ops"

    with pytest.raises(AppError, match="already exists"):
        await services.registries.create({"id": "reg_ops", "name": "Duplicate"})


async def test_registry_delete_blocks_active_connectors(service_scope) -> None:
    services, items, *_ = service_scope
    items.items.append(make_connector())

    with pytest.raises(AppError, match="active connector"):
        await services.registries.soft_delete("reg_default")

    items.items[0] = items.items[0].model_copy(update={"status": "DELETED"})
    deleted = await services.registries.soft_delete("reg_default")
    assert deleted.status == "DELETED"
