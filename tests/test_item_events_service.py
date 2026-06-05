from __future__ import annotations

import pytest

from app.middleware.error_handler import AppError


async def test_item_events_default_to_unread_and_mark_read(service_scope) -> None:
    services, _, _, events = service_scope

    first = await events.create(
        {
            "item_id": "service_bus_a3f9",
            "item_version": 1,
            "user_id": "beta_user",
            "event_type": "publish_succeeded",
            "message": "ok",
        }
    )
    await events.create(
        {
            "item_id": "service_bus_a3f9",
            "item_version": 1,
            "user_id": "other_user",
            "event_type": "publish_succeeded",
            "message": "hidden",
        }
    )

    unread = await services.item_events.list({})
    assert [event.id for event in unread] == [first.id]

    marked = await services.item_events.mark_read(first.id)
    assert marked.read is True
    assert await services.item_events.list({}) == []
    assert len(await services.item_events.list({"unread_only": "false"})) == 1

    with pytest.raises(AppError, match="not found"):
        await services.item_events.mark_read("missing")
