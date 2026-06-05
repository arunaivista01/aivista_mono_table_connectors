from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from app.models.api_models import DataEnvelope, ItemEventResponse

router = APIRouter(prefix="/api/item-events", tags=["item-events"])


@router.get("", response_model=DataEnvelope[list[ItemEventResponse]])
async def list_item_events(request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.item_events.list(dict(request.query_params))}


@router.patch("/{id}", response_model=DataEnvelope[ItemEventResponse])
async def mark_item_event_read(id: str, request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.item_events.mark_read(id)}
