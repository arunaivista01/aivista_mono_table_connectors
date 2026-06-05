from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from urllib.parse import quote_plus

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str | None = Field(default=None, alias="DATABASE_URL")
    db_host: str = Field(default="localhost", alias="DB_HOST")
    db_port: int = Field(default=5432, alias="DB_PORT")
    db_name: str = Field(default="connector_registry", alias="DB_NAME")
    db_user: str = Field(default="postgres", alias="DB_USER")
    db_password: str = Field(default="postgres", alias="DB_PASSWORD")
    db_ssl: bool = Field(default=False, alias="DB_SSL")
    db_ssl_reject_unauthorized: bool = Field(default=True, alias="DB_SSL_REJECT_UNAUTHORIZED")

    auto_migrate: bool = Field(default=False, alias="AUTO_MIGRATE")
    db_migration_file: str = Field(default="migrations/001_init.sql", alias="DB_MIGRATION_FILE")

    config_dir: str = Field(default="config", alias="CONFIG_DIR")
    connector_catalog_file: str = Field(default="connector.yml", alias="CONNECTOR_CATALOG_FILE")
    connector_catalog_path: str | None = Field(default=None, alias="CONNECTOR_CATALOG_PATH")
    required_connector_subtypes: str = Field(
        default="service-bus,mcp,custom",
        alias="REQUIRED_CONNECTOR_SUBTYPES",
    )

    active_provider: str = Field(default="azure", alias="ACTIVE_PROVIDER")
    default_actor: str = Field(default="system", alias="DEFAULT_ACTOR")
    public_base_url: str = Field(default="http://localhost:3000", alias="PUBLIC_BASE_URL")
    openapi_json_path: str = Field(default="/openapi.json", alias="OPENAPI_JSON_PATH")
    api_docs_path: str = Field(default="/api-docs", alias="API_DOCS_PATH")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @property
    def resolved_database_url(self) -> str:
        if self.database_url:
            return self.database_url
        user = quote_plus(self.db_user)
        password = quote_plus(self.db_password)
        return f"postgresql://{user}:{password}@{self.db_host}:{self.db_port}/{self.db_name}"

    @property
    def resolved_catalog_path(self) -> Path:
        if self.connector_catalog_path:
            return Path(self.connector_catalog_path)
        return Path(self.config_dir) / self.connector_catalog_file

    @property
    def required_subtypes(self) -> list[str]:
        return [item.strip() for item in self.required_connector_subtypes.split(",") if item.strip()]

    @property
    def migration_path(self) -> Path:
        return Path(self.db_migration_file)


@lru_cache
def get_settings() -> Settings:
    return Settings()
