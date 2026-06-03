$ErrorActionPreference = "Stop"

$appImage = "itemregistry-api:local"
$networkName = "itemregistry-net"
$dbContainer = "itemregistry-db"
$apiContainer = "itemregistry-api"
$dbVolume = "itemregistry-pgdata"
$databaseUrl = "postgres://postgres:postgres@${dbContainer}:5432/mono_table_app"
$hostPort = $env:ITEMREGISTRY_PORT

if (-not $hostPort) {
  $hostPort = "3000"
}

if (-not (Get-Command podman -ErrorAction SilentlyContinue)) {
  throw "Podman is required but was not found on PATH."
}

$existingNetwork = podman network exists $networkName; $networkExit = $LASTEXITCODE
if ($networkExit -ne 0) {
  podman network create $networkName | Out-Null
}

$existingDb = podman container exists $dbContainer; $dbExit = $LASTEXITCODE
if ($dbExit -ne 0) {
  podman run -d `
    --name $dbContainer `
    --network $networkName `
    -e POSTGRES_DB=mono_table_app `
    -e POSTGRES_USER=postgres `
    -e POSTGRES_PASSWORD=postgres `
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
  podman exec $dbContainer pg_isready -U postgres -d mono_table_app | Out-Null
  if ($LASTEXITCODE -eq 0) {
    break
  }
  if ($attempt -eq 60) {
    throw "PostgreSQL did not become ready."
  }
  Start-Sleep -Seconds 1
}

podman build --format docker -t $appImage -f Containerfile . | Out-Host
if ($LASTEXITCODE -ne 0) {
  throw "Podman image build failed."
}

Write-Host "Resetting and seeding database..."
podman run --rm `
  --network $networkName `
  -e DATABASE_URL=$databaseUrl `
  -e NODE_ENV=production `
  -e ACTIVE_PROVIDER=aws_bedrock `
  $appImage `
  node dist/scripts/reset.js | Out-Host
if ($LASTEXITCODE -ne 0) {
  throw "Database reset/seed container failed."
}

$existingApi = podman container exists $apiContainer; $apiExit = $LASTEXITCODE
if ($apiExit -eq 0) {
  podman rm -f $apiContainer | Out-Null
}

podman run -d `
  --name $apiContainer `
  --network $networkName `
  -p "${hostPort}:3000" `
  -e PORT=3000 `
  -e DATABASE_URL=$databaseUrl `
  -e NODE_ENV=production `
  -e ACTIVE_PROVIDER=aws_bedrock `
  $appImage | Out-Null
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

Write-Host "Podman stack is running."
Write-Host "Swagger: http://localhost:${hostPort}/api-docs"
Write-Host "Health:  $healthUrl"
