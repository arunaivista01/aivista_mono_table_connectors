from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

RegistryStatus = Literal["ACTIVE", "DELETED"]
ItemStatus = Literal["DRAFT", "PUBLISHING", "PUBLISHED", "ERROR", "DELETED"]
EventType = Literal["publish_succeeded", "publish_failed"]


class Registry(BaseModel):
    id: str
    name: str
    author: str
    status: RegistryStatus = "ACTIVE"

    model_config = ConfigDict(from_attributes=True)


class Item(BaseModel):
    id: str
    version: int
    name: str
    description: str | None = None
    type: Literal["connector"] = "connector"
    sub_type: str
    registry_id: str
    sub_type_version: int
    status: ItemStatus
    config: dict[str, Any]
    dependencies: list[Any]
    runtime_ref: str | None = None
    status_detail: str | None = None
    author: str
    published_by: str | None = None
    published_at: datetime | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class ItemEvent(BaseModel):
    id: str
    item_id: str
    item_version: int
    user_id: str
    event_type: EventType
    message: str
    read: bool = False
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
