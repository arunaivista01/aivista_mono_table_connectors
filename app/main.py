from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass

from fastapi import FastAPI

from app.config.openapi import configure_openapi_metadata
from app.config.settings import Settings, get_settings
from app.db.pool import Database
from app.db.schema import apply_migration
from app.middleware.error_handler import install_error_handlers
from app.repositories.item_events_repository import PostgresItemEventsRepository
from app.repositories.items_repository import PostgresItemsRepository
from app.repositories.registries_repository import PostgresRegistriesRepository
from app.routes import catalog, connectors, health, item_events, registries
from app.services.catalog_service import CatalogService
from app.services.connectors_service import ConnectorsService
from app.services.item_events_service import ItemEventsService
from app.services.registries_service import RegistriesService
from app.services.validation_service import ValidationService


@dataclass
class ServiceContainer:
    database: Database | None
    catalog: CatalogService
    validation: ValidationService
    registries: RegistriesService
    connectors: ConnectorsService
    item_events: ItemEventsService


def build_services(settings: Settings) -> ServiceContainer:
    database = Database(settings)
    catalog_service = CatalogService(settings)
    validation_service = ValidationService(catalog_service)
    registries_repository = PostgresRegistriesRepository(database)
    items_repository = PostgresItemsRepository(database)
    item_events_repository = PostgresItemEventsRepository(database)

    registries_service = RegistriesService(registries_repository, settings)
    item_events_service = ItemEventsService(item_events_repository, settings)
    connectors_service = ConnectorsService(
        items_repository,
        registries_repository,
        item_events_repository,
        validation_service,
        catalog_service,
        settings,
    )
    return ServiceContainer(
        database=database,
        catalog=catalog_service,
        validation=validation_service,
        registries=registries_service,
        connectors=connectors_service,
        item_events=item_events_service,
    )


def create_app(settings: Settings | None = None, services: ServiceContainer | None = None) -> FastAPI:
    resolved_settings = settings or get_settings()
    resolved_services = services or build_services(resolved_settings)
    resolved_services.catalog.get_connectors_catalog()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if resolved_settings.auto_migrate:
            if resolved_services.database is None:
                raise RuntimeError("AUTO_MIGRATE requires a database service")
            await apply_migration(resolved_services.database, resolved_settings.migration_path)
        yield
        if resolved_services.database is not None:
            await resolved_services.database.disconnect()

    app = FastAPI(
        lifespan=lifespan,
        docs_url=resolved_settings.api_docs_path,
        openapi_url=resolved_settings.openapi_json_path,
        redoc_url=None,
        title="AIVista Connector Registry API",
        version="0.1.0",
        servers=[{"url": resolved_settings.public_base_url}],
    )
    app.state.settings = resolved_settings
    app.state.services = resolved_services
    configure_openapi_metadata(app, resolved_settings)
    install_error_handlers(app)

    app.include_router(health.router)
    app.include_router(catalog.router)
    app.include_router(registries.router)
    app.include_router(connectors.router)
    app.include_router(item_events.router)
    return app


app = create_app()
