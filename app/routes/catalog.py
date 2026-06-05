from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from app.models.api_models import DataEnvelope

router = APIRouter(prefix="/api/catalog", tags=["catalog"])


@router.get("/connectors", response_model=DataEnvelope[dict[str, Any]])
async def get_connectors_catalog(request: Request) -> dict[str, Any]:
    return {"data": request.app.state.services.catalog.get_connectors_catalog()}
