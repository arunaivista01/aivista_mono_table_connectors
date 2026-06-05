from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from app.config.settings import Settings
from app.middleware.error_handler import validation_error


class CatalogService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._catalog: dict[str, dict[str, Any]] | None = None

    def get_connectors_catalog(self) -> dict[str, dict[str, Any]]:
        if self._catalog is None:
            self._catalog = self._load_catalog(self.settings.resolved_catalog_path)
        return self._catalog

    def get_connector_entry(self, sub_type: str) -> dict[str, Any] | None:
        return self.get_connectors_catalog().get(sub_type)

    def required_subtypes_present(self) -> bool:
        catalog = self.get_connectors_catalog()
        return all(subtype in catalog for subtype in self.settings.required_subtypes)

    def _load_catalog(self, path: Path) -> dict[str, dict[str, Any]]:
        if path.name == "connector.yaml":
            raise validation_error("Default connector catalog must use config/connector.yml, not connector.yaml")
        if not path.exists():
            raise validation_error("Connector catalog file does not exist", {"path": str(path)})

        raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        if not isinstance(raw, dict):
            raise validation_error("Connector catalog must be a YAML object", {"path": str(path)})

        for subtype, entry in raw.items():
            if not isinstance(entry, dict):
                raise validation_error("Connector catalog entries must be YAML objects", {"sub_type": subtype})
            missing = [key for key in ("version", "name", "config_schema") if key not in entry]
            if missing:
                raise validation_error(
                    "Connector catalog entry is missing required keys",
                    {"sub_type": subtype, "missing": missing},
                )

        missing_subtypes = [subtype for subtype in self.settings.required_subtypes if subtype not in raw]
        if missing_subtypes:
            raise validation_error("Connector catalog is missing required subtypes", {"missing": missing_subtypes})

        return raw
