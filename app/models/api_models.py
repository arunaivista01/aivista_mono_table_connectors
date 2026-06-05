from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.domain import EventType, ItemStatus, RegistryStatus


class DataEnvelope[T](BaseModel):
    data: T


class ErrorBody(BaseModel):
    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class ErrorEnvelope(BaseModel):
    error: ErrorBody


class HealthResponse(BaseModel):
    status: Literal["ok"]


class RegistryCreateRequest(BaseModel):
    id: str
    name: str
    author: str | None = None

    model_config = ConfigDict(extra="forbid")


class RegistryResponse(BaseModel):
    id: str
    name: str
    author: str
    status: RegistryStatus


class ConnectorCreateRequest(BaseModel):
    id: str | None = None
    registry_id: str
    name: str | None = None
    description: str | None = None
    type: str | None = None
    sub_type: str | None = None
    sub_type_version: int | None = None
    config: dict[str, Any] | None = None
    dependencies: list[Any] | None = None
    author: str | None = None

    model_config = ConfigDict(extra="forbid")


class ConnectorPatchRequest(BaseModel):
    registry_id: str | None = None
    id: str | None = None
    name: str | None = None
    description: str | None = None
    type: str | None = None
    sub_type: str | None = None
    sub_type_version: int | None = None
    config: dict[str, Any] | None = None
    dependencies: list[Any] | None = None
    version: int | None = None
    status: str | None = None
    runtime_ref: str | None = None
    status_detail: str | None = None
    author: str | None = None
    published_by: str | None = None
    published_at: datetime | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    model_config = ConfigDict(extra="forbid")


class ConnectorDeleteRequest(BaseModel):
    id: str | None = None
    version: int | None = None
    registry_id: str | None = None

    model_config = ConfigDict(extra="forbid")


class ConnectorPublishRequest(BaseModel):
    registry_id: str
    user_id: str | None = None

    model_config = ConfigDict(extra="forbid")


class ConnectorCreateFromVersionRequest(BaseModel):
    registry_id: str
    author: str | None = None

    model_config = ConfigDict(extra="forbid")


class ConnectorMutationResponse(BaseModel):
    id: str
    version: int
    registry_id: str
    status: ItemStatus
    sub_type: str
    sub_type_version: int
    message: str | None = None


class ConnectorResponse(ConnectorMutationResponse):
    name: str
    description: str | None = None
    type: Literal["connector"]
    config: dict[str, Any]
    dependencies: list[Any]
    runtime_ref: str | None = None
    status_detail: str | None = None
    author: str
    published_by: str | None = None
    published_at: datetime | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ItemEventResponse(BaseModel):
    id: str
    item_id: str
    item_version: int
    user_id: str
    event_type: EventType
    message: str
    read: bool
    created_at: datetime | None = None
