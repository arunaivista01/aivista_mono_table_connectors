from __future__ import annotations

from typing import Any

from fastapi import APIRouter, BackgroundTasks, Body, Request, status
from fastapi.responses import JSONResponse

from app.models.api_models import (
    ConnectorCreateFromVersionRequest,
    ConnectorCreateRequest,
    ConnectorDeleteRequest,
    ConnectorMutationResponse,
    ConnectorPatchRequest,
    ConnectorPublishRequest,
    ConnectorResponse,
    DataEnvelope,
)

router = APIRouter(prefix="/api/connectors", tags=["connectors"])


@router.post("", response_model=DataEnvelope[ConnectorMutationResponse], status_code=status.HTTP_201_CREATED)
async def create_connector(body: ConnectorCreateRequest, request: Request) -> JSONResponse:
    status_code, data = await request.app.state.services.connectors.create_or_update(body.model_dump(exclude_none=True))
    return JSONResponse(status_code=status_code, content={"data": data})


@router.get("", response_model=DataEnvelope[list[ConnectorResponse]])
async def list_connectors(request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.connectors.list(dict(request.query_params))}


@router.post("/delete", response_model=DataEnvelope[ConnectorMutationResponse])
async def delete_connector_from_body(body: ConnectorDeleteRequest, request: Request) -> dict[str, Any]:
    data = await request.app.state.services.connectors.soft_delete_from_body(body.model_dump(exclude_none=True))
    return {"data": data}


@router.get("/{id}/versions", response_model=DataEnvelope[list[ConnectorResponse]])
async def get_connector_versions(id: str, request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.connectors.versions(id, dict(request.query_params))}


@router.get("/{id}/{version}", response_model=DataEnvelope[ConnectorResponse])
async def get_connector(id: str, version: int, request: Request) -> dict[str, Any]:
    return {"data": await request.app.state.services.connectors.get(id, version, dict(request.query_params))}


@router.patch("/{id}/{version}", response_model=DataEnvelope[ConnectorMutationResponse])
async def update_connector(
    id: str,
    version: int,
    request: Request,
    body: ConnectorPatchRequest | None = Body(default=None),
) -> dict[str, Any]:
    input_body = body.model_dump(exclude_unset=True) if body else {}
    data = await request.app.state.services.connectors.update(id, version, input_body, dict(request.query_params))
    return {"data": data}


@router.delete("/{id}/{version}", response_model=DataEnvelope[ConnectorMutationResponse])
async def delete_connector(
    id: str,
    version: int,
    request: Request,
    body: ConnectorDeleteRequest | None = Body(default=None),
) -> dict[str, Any]:
    input_body = body.model_dump(exclude_none=True) if body else {}
    data = await request.app.state.services.connectors.soft_delete(id, version, input_body, dict(request.query_params))
    return {"data": data}


@router.post(
    "/{id}/{version}",
    response_model=DataEnvelope[ConnectorMutationResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_connector_from_version(
    id: str,
    version: int,
    body: ConnectorCreateFromVersionRequest,
    request: Request,
) -> dict[str, Any]:
    data = await request.app.state.services.connectors.create_from_version(
        id,
        version,
        body.model_dump(exclude_none=True),
    )
    return {"data": data}


@router.post(
    "/{id}/{version}/publish",
    response_model=DataEnvelope[ConnectorMutationResponse],
    status_code=status.HTTP_202_ACCEPTED,
)
async def publish_connector(
    id: str,
    version: int,
    body: ConnectorPublishRequest,
    background_tasks: BackgroundTasks,
    request: Request,
) -> dict[str, Any]:
    data, user_id = await request.app.state.services.connectors.request_publish(
        id,
        version,
        body.model_dump(exclude_none=True),
    )
    background_tasks.add_task(request.app.state.services.connectors.process_publish, id, version, user_id)
    return {"data": data}
