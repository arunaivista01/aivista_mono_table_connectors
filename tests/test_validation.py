from __future__ import annotations

import pytest

from app.middleware.error_handler import AppError
from app.services.validation_service import validate_schema
from tests.conftest import SERVICE_BUS_CONFIG


def test_validate_schema_accepts_valid_config(service_scope) -> None:
    services, *_ = service_scope
    schema = services.catalog.get_connector_entry("service-bus")["config_schema"]

    validate_schema(SERVICE_BUS_CONFIG, schema)


def test_validate_schema_rejects_invalid_config(service_scope) -> None:
    services, *_ = service_scope
    schema = services.catalog.get_connector_entry("service-bus")["config_schema"]

    with pytest.raises(AppError, match="Config validation failed"):
        validate_schema({"namespace": "claims.servicebus.windows.net"}, schema)


def test_validation_service_rejects_dependencies_and_unknown_subtype(service_scope) -> None:
    services, *_ = service_scope

    services.validation.validate_connector_dependencies_empty([])

    with pytest.raises(AppError, match=r"dependencies must be \[\]"):
        services.validation.validate_connector_dependencies_empty([{"id": "x", "version": 1}])

    with pytest.raises(AppError, match="Unknown connector"):
        services.validation.get_connector_sub_type_version("unknown")
