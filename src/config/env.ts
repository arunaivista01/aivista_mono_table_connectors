import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: process.env.ENV_FILE });

const readString = (name: string, fallback?: string) => {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  return value.trim();
};

const readNumber = (name: string, fallback: number) => {
  const raw = readString(name);
  if (raw === undefined) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`${name} must be a number`);
  }
  return value;
};

const readBoolean = (name: string, fallback: boolean) => {
  const raw = readString(name);
  if (raw === undefined) {
    return fallback;
  }
  if (["1", "true", "yes", "on"].includes(raw.toLowerCase())) {
    return true;
  }
  if (["0", "false", "no", "off"].includes(raw.toLowerCase())) {
    return false;
  }
  throw new Error(`${name} must be true or false`);
};

const readList = (name: string, fallback: string[]) => {
  const raw = readString(name);
  if (raw === undefined) {
    return fallback;
  }
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
};

const readRoutePath = (name: string, fallback: string) => {
  const value = readString(name, fallback) as string;
  return value.startsWith("/") ? value : `/${value}`;
};

const resolveFromWorkspace = (configuredPath: string) =>
  path.isAbsolute(configuredPath) ? configuredPath : path.resolve(process.cwd(), configuredPath);

const databaseUrl = readString("DATABASE_URL");
const dbHost = readString("DB_HOST");
const dbName = readString("DB_NAME");
const dbUser = readString("DB_USER");
const dbPassword = readString("DB_PASSWORD");
const hasDiscreteDatabaseConfig = Boolean(dbHost || dbName || dbUser || dbPassword);

const sslMode = readString("DB_SSL", readString("PGSSLMODE", "false"))?.toLowerCase();
const sslEnabled = sslMode !== undefined && !["false", "0", "off", "no", "disable"].includes(sslMode);
const sslRejectUnauthorized = readBoolean("DB_SSL_REJECT_UNAUTHORIZED", sslMode === "verify-full");

const connectorCatalogPath = resolveFromWorkspace(
  readString(
    "CONNECTOR_CATALOG_PATH",
    path.join(readString("CONFIG_DIR", "config") as string, readString("CONNECTOR_CATALOG_FILE", "connector.yml") as string)
  ) as string
);

const schemaMigrationPath = resolveFromWorkspace(readString("DB_MIGRATION_FILE", path.join("migrations", "001_init.sql")) as string);

export const env = {
  appName: readString("APP_NAME", "mono_table_app") as string,
  port: readNumber("PORT", 3000),
  nodeEnv: readString("NODE_ENV", "development") as string,
  activeProvider: readString("ACTIVE_PROVIDER", "aws_bedrock") as string,
  defaultActor: readString("DEFAULT_ACTOR", "beta_user") as string,
  publicBaseUrl: readString("PUBLIC_BASE_URL", `http://localhost:${readNumber("PORT", 3000)}`) as string,
  openApiServerDescription: readString("OPENAPI_SERVER_DESCRIPTION", "Configured API server") as string,
  openApiJsonPath: readRoutePath("OPENAPI_JSON_PATH", "/openapi.json"),
  apiDocsPath: readRoutePath("API_DOCS_PATH", "/api-docs"),
  apiDocsTitle: readString("API_DOCS_TITLE", "Connector Registry API Docs") as string,
  swaggerUiCssUrl: readString("SWAGGER_UI_CSS_URL", "https://unpkg.com/swagger-ui-dist@5/swagger-ui.css") as string,
  swaggerUiBundleUrl: readString("SWAGGER_UI_BUNDLE_URL", "https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js") as string,
  connectorCatalogPath,
  requiredConnectorSubtypes: readList("REQUIRED_CONNECTOR_SUBTYPES", ["service-bus", "mcp", "custom"]),
  autoMigrate: readBoolean("AUTO_MIGRATE", true),
  schemaMigrationPath,
  database: {
    url: databaseUrl,
    host: dbHost,
    port: readNumber("DB_PORT", 5432),
    name: dbName,
    user: dbUser,
    password: dbPassword,
    hasDiscreteConfig: hasDiscreteDatabaseConfig,
    ssl: sslEnabled ? { rejectUnauthorized: sslRejectUnauthorized } : undefined,
    maxPoolSize: readNumber("DB_MAX_POOL_SIZE", 10),
    idleTimeoutMillis: readNumber("DB_IDLE_TIMEOUT_MS", 30000),
    connectionTimeoutMillis: readNumber("DB_CONNECTION_TIMEOUT_MS", 10000),
    applicationName: readString("DB_APPLICATION_NAME", readString("APP_NAME", "mono_table_app"))
  }
};

export const getDatabaseConfig = () => {
  const baseConfig = {
    ssl: env.database.ssl,
    max: env.database.maxPoolSize,
    idleTimeoutMillis: env.database.idleTimeoutMillis,
    connectionTimeoutMillis: env.database.connectionTimeoutMillis,
    application_name: env.database.applicationName
  };

  if (env.database.url) {
    return {
      ...baseConfig,
      connectionString: env.database.url
    };
  }

  if (env.database.hasDiscreteConfig) {
    const missing = [
      ["DB_HOST", env.database.host],
      ["DB_NAME", env.database.name],
      ["DB_USER", env.database.user],
      ["DB_PASSWORD", env.database.password]
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);

    if (missing.length) {
      throw new Error(`Incomplete database configuration. Missing: ${missing.join(", ")}`);
    }

    return {
      ...baseConfig,
      host: env.database.host,
      port: env.database.port,
      database: env.database.name,
      user: env.database.user,
      password: env.database.password
    };
  }

  throw new Error("Set DATABASE_URL or DB_HOST, DB_NAME, DB_USER, and DB_PASSWORD before using database APIs.");
};
