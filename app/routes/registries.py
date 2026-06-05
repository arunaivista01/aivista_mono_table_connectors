from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request, status

from app.models.api_models import DataEnvelope, RegistryCreateRequest, RegistryResponse

router = APIRouter(prefix="/api/registries", tags=["registries"])


@router.post("", response_model=DataEnvelope[RegistryResponse], status_code=status.HTTP_201_CREATED)
async def create_registry(body: RegistryCreateRequest, request: Request) -> dict[str, Any]:
    registry = await request.app.state.services.registries.create(body.model_dump(exclude_none=True))
    return {"data": registry}


@router.get("", response_model=DataEnvelope[list[RegistryResponse]])
async def list_registries(request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.registries.list()}


@router.get("/{id}", response_model=DataEnvelope[RegistryResponse])
async def get_registry(id: str, request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.registries.get(id)}


@router.delete("/{id}", response_model=DataEnvelope[RegistryResponse])
async def delete_registry(id: str, request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.registries.soft_delete(id)}
