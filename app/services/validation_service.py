from __future__ import annotations

from typing import Any

from jsonschema import Draft202012Validator
from jsonschema import ValidationError as JsonSchemaValidationError

from app.middleware.error_handler import validation_error
from app.services.catalog_service import CatalogService


def validate_schema(config: dict[str, Any], schema: dict[str, Any]) -> None:
    try:
        validator = Draft202012Validator(schema)
        validator.validate(config)
    except JsonSchemaValidationError as exc:
        path = ".".join(str(part) for part in exc.absolute_path)
        details = {"path": path, "validator": exc.validator}
        raise validation_error(f"Config validation failed: {exc.message}", details) from exc


class ValidationService:
    def __init__(self, catalog: CatalogService) -> None:
        self.catalog = catalog

    def get_connector_sub_type_version(self, sub_type: str) -> int:
        entry = self.catalog.get_connector_entry(sub_type)
        if not entry:
            raise validation_error(f"Unknown connector sub_type: {sub_type}")
        version = entry.get("version")
        if not isinstance(version, int):
            raise validation_error("Connector catalog version must be an integer", {"sub_type": sub_type})
        return version

    def validate_connector_config(self, sub_type: str, config: dict[str, Any]) -> None:
        entry = self.catalog.get_connector_entry(sub_type)
        if not entry:
            raise validation_error(f"Unknown connector sub_type: {sub_type}")
        schema = entry.get("config_schema")
        if not isinstance(schema, dict):
            raise validation_error("Connector catalog config_schema must be an object", {"sub_type": sub_type})
        validate_schema(config, schema)

    def validate_connector_dependencies_empty(self, dependencies: Any) -> None:
        if dependencies is None:
            return
        if not isinstance(dependencies, list) or len(dependencies) != 0:
            raise validation_error("dependencies must be [] for connectors")
