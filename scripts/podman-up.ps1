$ErrorActionPreference = "Stop"

function Read-Setting {
  param(
    [string] $Name,
    [string] $Fallback
  )

  $value = [Environment]::GetEnvironmentVariable($Name)
  if ([string]::IsNullOrWhiteSpace($value)) {
    return $Fallback
  }
  return $value
}

function Add-EnvArg {
  param(
    [System.Collections.Generic.List[string]] $TargetArgs,
    [string] $Name,
    [string] $Value
  )

  if (-not [string]::IsNullOrWhiteSpace($Value)) {
    $TargetArgs.Add("-e")
    $TargetArgs.Add("${Name}=${Value}")
  }
}

$appImage = Read-Setting "ITEMREGISTRY_APP_IMAGE" "itemregistry-api:local"
$networkName = Read-Setting "ITEMREGISTRY_NETWORK" "itemregistry-net"
$dbContainer = Read-Setting "ITEMREGISTRY_DB_CONTAINER" "itemregistry-db"
$apiContainer = Read-Setting "ITEMREGISTRY_API_CONTAINER" "itemregistry-api"
$dbVolume = Read-Setting "ITEMREGISTRY_DB_VOLUME" "itemregistry-pgdata"
$dbName = Read-Setting "ITEMREGISTRY_DB_NAME" "mono_table_app"
$dbUser = Read-Setting "ITEMREGISTRY_DB_USER" "postgres"
$dbPassword = Read-Setting "ITEMREGISTRY_DB_PASSWORD" "postgres"
$dbPort = Read-Setting "ITEMREGISTRY_DB_PORT" "5432"
$hostPort = Read-Setting "ITEMREGISTRY_PORT" (Read-Setting "PORT" "3000")
$containerPort = Read-Setting "ITEMREGISTRY_CONTAINER_PORT" "3000"
$databaseUrl = Read-Setting "ITEMREGISTRY_DATABASE_URL" (Read-Setting "DATABASE_URL" "")
$useLocalDatabase = [string]::IsNullOrWhiteSpace($databaseUrl)

if ($useLocalDatabase) {
  $databaseUrl = "postgres://${dbUser}:${dbPassword}@${dbContainer}:${dbPort}/${dbName}"
}

if (-not (Get-Command podman -ErrorAction SilentlyContinue)) {
  throw "Podman is required but was not found on PATH."
}

$existingNetwork = podman network exists $networkName; $networkExit = $LASTEXITCODE
if ($networkExit -ne 0) {
  podman network create $networkName | Out-Null
}

if ($useLocalDatabase) {
  $existingDb = podman container exists $dbContainer; $dbExit = $LASTEXITCODE
  if ($dbExit -ne 0) {
    podman run -d `
      --name $dbContainer `
      --network $networkName `
      -e POSTGRES_DB=$dbName `
      -e POSTGRES_USER=$dbUser `
      -e POSTGRES_PASSWORD=$dbPassword `
      -v "${dbVolume}:/var/lib/postgresql/data" `
      docker.io/library/postgres:16-alpine | Out-Null
  } else {
    $dbRunning = podman inspect -f "{{.State.Running}}" $dbContainer
    if ($dbRunning -ne "true") {
      podman start $dbContainer | Out-Null
    }
  }

  Write-Host "Waiting for PostgreSQL..."
  for ($attempt = 1; $attempt -le 60; $attempt++) {
    podman exec $dbContainer pg_isready -U $dbUser -d $dbName | Out-Null
    if ($LASTEXITCODE -eq 0) {
      break
    }
    if ($attempt -eq 60) {
      throw "PostgreSQL did not become ready."
    }
    Start-Sleep -Seconds 1
  }
} else {
  Write-Host "Using external PostgreSQL connection from DATABASE_URL/ITEMREGISTRY_DATABASE_URL."
}

podman build --format docker --build-arg APP_PORT=$containerPort -t $appImage -f Containerfile . | Out-Host
if ($LASTEXITCODE -ne 0) {
  throw "Podman image build failed."
}

$sharedEnvArgs = [System.Collections.Generic.List[string]]::new()
Add-EnvArg $sharedEnvArgs "DATABASE_URL" $databaseUrl
Add-EnvArg $sharedEnvArgs "NODE_ENV" (Read-Setting "NODE_ENV" "production")
Add-EnvArg $sharedEnvArgs "APP_NAME" (Read-Setting "APP_NAME" "mono_table_app")
Add-EnvArg $sharedEnvArgs "ACTIVE_PROVIDER" (Read-Setting "ACTIVE_PROVIDER" "aws_bedrock")
Add-EnvArg $sharedEnvArgs "DEFAULT_ACTOR" (Read-Setting "DEFAULT_ACTOR" "beta_user")
Add-EnvArg $sharedEnvArgs "CONFIG_DIR" (Read-Setting "CONFIG_DIR" "config")
Add-EnvArg $sharedEnvArgs "CONNECTOR_CATALOG_FILE" (Read-Setting "CONNECTOR_CATALOG_FILE" "connector.yml")
Add-EnvArg $sharedEnvArgs "CONNECTOR_CATALOG_PATH" (Read-Setting "CONNECTOR_CATALOG_PATH" "")
Add-EnvArg $sharedEnvArgs "REQUIRED_CONNECTOR_SUBTYPES" (Read-Setting "REQUIRED_CONNECTOR_SUBTYPES" "service-bus,mcp,custom")
Add-EnvArg $sharedEnvArgs "DB_MIGRATION_FILE" (Read-Setting "DB_MIGRATION_FILE" "migrations/001_init.sql")
Add-EnvArg $sharedEnvArgs "SEED_SQL_FILE" (Read-Setting "SEED_SQL_FILE" "seeds/seed.sql")
Add-EnvArg $sharedEnvArgs "DB_SSL" (Read-Setting "DB_SSL" "")
Add-EnvArg $sharedEnvArgs "DB_SSL_REJECT_UNAUTHORIZED" (Read-Setting "DB_SSL_REJECT_UNAUTHORIZED" "")
Add-EnvArg $sharedEnvArgs "DB_MAX_POOL_SIZE" (Read-Setting "DB_MAX_POOL_SIZE" "")
Add-EnvArg $sharedEnvArgs "DB_IDLE_TIMEOUT_MS" (Read-Setting "DB_IDLE_TIMEOUT_MS" "")
Add-EnvArg $sharedEnvArgs "DB_CONNECTION_TIMEOUT_MS" (Read-Setting "DB_CONNECTION_TIMEOUT_MS" "")
Add-EnvArg $sharedEnvArgs "DB_APPLICATION_NAME" (Read-Setting "DB_APPLICATION_NAME" "")
Add-EnvArg $sharedEnvArgs "PUBLIC_BASE_URL" (Read-Setting "PUBLIC_BASE_URL" "http://localhost:${hostPort}")
Add-EnvArg $sharedEnvArgs "OPENAPI_SERVER_DESCRIPTION" (Read-Setting "OPENAPI_SERVER_DESCRIPTION" "Configured API server")
Add-EnvArg $sharedEnvArgs "OPENAPI_JSON_PATH" (Read-Setting "OPENAPI_JSON_PATH" "/openapi.json")
Add-EnvArg $sharedEnvArgs "API_DOCS_PATH" (Read-Setting "API_DOCS_PATH" "/api-docs")
Add-EnvArg $sharedEnvArgs "API_DOCS_TITLE" (Read-Setting "API_DOCS_TITLE" "Connector Registry API Docs")
Add-EnvArg $sharedEnvArgs "SWAGGER_UI_CSS_URL" (Read-Setting "SWAGGER_UI_CSS_URL" "https://unpkg.com/swagger-ui-dist@5/swagger-ui.css")
Add-EnvArg $sharedEnvArgs "SWAGGER_UI_BUNDLE_URL" (Read-Setting "SWAGGER_UI_BUNDLE_URL" "https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js")

$resetOnStart = Read-Setting "ITEMREGISTRY_RESET_ON_START" "true"
if ($resetOnStart -eq "true") {
  Write-Host "Resetting and seeding database..."
  $resetArgs = @("run", "--rm", "--network", $networkName) + $sharedEnvArgs.ToArray() + @($appImage, "node", "dist/scripts/reset.js")
  & podman @resetArgs | Out-Host
  if ($LASTEXITCODE -ne 0) {
    throw "Database reset/seed container failed."
  }
} else {
  Write-Host "Applying idempotent database schema migration..."
  $migrateArgs = @("run", "--rm", "--network", $networkName) + $sharedEnvArgs.ToArray() + @($appImage, "node", "dist/scripts/migrate.js")
  & podman @migrateArgs | Out-Host
  if ($LASTEXITCODE -ne 0) {
    throw "Database migration container failed."
  }
}

$existingApi = podman container exists $apiContainer; $apiExit = $LASTEXITCODE
if ($apiExit -eq 0) {
  podman rm -f $apiContainer | Out-Null
}

$apiEnvArgs = [System.Collections.Generic.List[string]]::new()
$sharedEnvArgs | ForEach-Object { $apiEnvArgs.Add($_) }
Add-EnvArg $apiEnvArgs "PORT" $containerPort
Add-EnvArg $apiEnvArgs "AUTO_MIGRATE" (Read-Setting "AUTO_MIGRATE" "true")

$apiRunArgs = @("run", "-d", "--name", $apiContainer, "--network", $networkName, "-p", "${hostPort}:${containerPort}") + $apiEnvArgs.ToArray() + @($appImage)
& podman @apiRunArgs | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw "API container failed to start."
}

$healthUrl = "http://localhost:${hostPort}/health"
Write-Host "Waiting for API at $healthUrl..."
for ($attempt = 1; $attempt -le 60; $attempt++) {
  try {
    $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 2
    if ($response.StatusCode -eq 200) {
      break
    }
  } catch {
  }
  if ($attempt -eq 60) {
    podman logs $apiContainer
    throw "API did not become healthy."
  }
  Start-Sleep -Seconds 1
}

$docsPath = Read-Setting "API_DOCS_PATH" "/api-docs"
Write-Host "Podman stack is running."
Write-Host "Swagger: http://localhost:${hostPort}${docsPath}"
Write-Host "Health:  $healthUrl"
