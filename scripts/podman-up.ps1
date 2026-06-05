param(
    [int]$Port = 3000,
    [string]$ImageName = "aivista-connectors-fastapi",
    [string]$ApiContainer = "aivista-connectors-api",
    [string]$DbContainer = "aivista-connectors-postgres",
    [string]$DbPassword = "postgres"
)

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$externalDatabaseUrl = $env:DATABASE_URL
if (-not $externalDatabaseUrl) { $externalDatabaseUrl = $env:ITEMREGISTRY_DATABASE_URL }

Set-Location $repo
podman build -t $ImageName -f Containerfile .
if ($LASTEXITCODE -ne 0) {
    throw "API image build failed. Check Podman image registry connectivity and certificate trust."
}

if (-not $externalDatabaseUrl) {
    $dbExists = podman ps -a --format "{{.Names}}" | Select-String -SimpleMatch $DbContainer
    if (-not $dbExists) {
        podman run -d --name $DbContainer `
            -e POSTGRES_USER=postgres `
            -e POSTGRES_PASSWORD=$DbPassword `
            -e POSTGRES_DB=connector_registry `
            -p 5432:5432 `
            docker.io/library/postgres:16
        if ($LASTEXITCODE -ne 0) {
            throw "PostgreSQL container start failed. Check Podman image registry connectivity and certificate trust."
        }
    } else {
        podman start $DbContainer | Out-Null
        if ($LASTEXITCODE -ne 0) {
            throw "PostgreSQL container could not be started."
        }
    }

    for ($i = 0; $i -lt 45; $i++) {
        podman exec $DbContainer pg_isready -U postgres -d connector_registry | Out-Null
        if ($LASTEXITCODE -eq 0) {
            break
        }
        Start-Sleep -Seconds 2
    }
    if ($LASTEXITCODE -ne 0) {
        podman logs $DbContainer
        throw "PostgreSQL did not become ready."
    }

    $externalDatabaseUrl = "postgresql://postgres:$DbPassword@host.containers.internal:5432/connector_registry"
}

$existingApi = podman ps -a --format "{{.Names}}" | Select-String -SimpleMatch $ApiContainer
if ($existingApi) {
    podman rm -f $ApiContainer | Out-Null
}

podman run -d --name $ApiContainer `
    -e DATABASE_URL=$externalDatabaseUrl `
    -e AUTO_MIGRATE=true `
    -e PUBLIC_BASE_URL="http://localhost:$Port" `
    -p "${Port}:3000" `
    $ImageName | Out-Null

$healthUrl = "http://localhost:$Port/health"
for ($i = 0; $i -lt 45; $i++) {
    try {
        $response = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
        if ($response.status -eq "ok") {
            Write-Host "API is ready at http://localhost:$Port"
            Write-Host "Swagger UI: http://localhost:$Port/api-docs"
            exit 0
        }
    } catch {
        Start-Sleep -Seconds 2
    }
}

podman logs $ApiContainer
throw "API did not become healthy at $healthUrl"
