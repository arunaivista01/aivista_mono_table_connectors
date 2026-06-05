from __future__ import annotations

from fastapi import FastAPI

from app.config.settings import Settings


def configure_openapi_metadata(app: FastAPI, settings: Settings) -> None:
    app.title = "AIVista Connector Registry API"
    app.version = "0.1.0"
    app.description = "Connector-only FastAPI backend backed by PostgreSQL registries, items, and item_events tables."
    app.servers = [
        {
            "url": "/",
            "description": "Current Swagger UI host",
        },
        {
            "url": settings.public_base_url.rstrip("/") or "/",
            "description": "Configured public base URL",
        },
    ]
