from __future__ import annotations


def test_connector_catalog_loads_required_subtypes(service_scope) -> None:
    services, *_ = service_scope
    catalog = services.catalog.get_connectors_catalog()

    assert {"service-bus", "mcp", "custom"}.issubset(catalog.keys())
    assert services.catalog.required_subtypes_present()
    assert catalog["service-bus"]["config_schema"]["type"] == "object"
