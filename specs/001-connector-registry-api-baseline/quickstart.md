# Quickstart: Connector Registry API Baseline

## Manual Run

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run dev
```

Update `.env` before starting. Use `DATABASE_URL` for Azure PostgreSQL or another external database, or use the discrete `DB_*` fields for local/test databases. With `AUTO_MIGRATE=true`, missing tables are created automatically and existing tables are skipped.

## Manual Smoke Checks

With the app running, verify the connector-only baseline:

```powershell
$baseUrl = $env:PUBLIC_BASE_URL
if (-not $baseUrl) { $baseUrl = "http://localhost:3000" }
$openApiPath = $env:OPENAPI_JSON_PATH
if (-not $openApiPath) { $openApiPath = "/openapi.json" }

curl.exe "$baseUrl/health"
curl.exe "$baseUrl/api/catalog/connectors"
curl.exe "$baseUrl$openApiPath"
```

Open Swagger UI:

```powershell
$docsPath = $env:API_DOCS_PATH
if (-not $docsPath) { $docsPath = "/api-docs" }
Start-Process "$baseUrl$docsPath"
```

## Removed Route Checks

These routes are intentionally removed and should return 404:

```powershell
curl.exe "$baseUrl/"
curl.exe "$baseUrl/api/catalog/agents"
curl.exe "$baseUrl/api/catalog/provider-models"
curl.exe "$baseUrl/api/items"
```

## Build And Test

```powershell
npm run build
npm test
```

## Podman Run

Use the Podman workflow only when container behavior needs verification:

```powershell
cd C:\Users\258746\Desktop\mono_table_app
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-up.ps1
```

After startup, check:

```powershell
curl.exe "$baseUrl/health"
curl.exe "$baseUrl/api/catalog/connectors"
curl.exe "$baseUrl$openApiPath"
```

Stop the stack:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-down.ps1
```

## Spec Kit Scaffold Note

The minimal scaffold was created manually because the populated repository caused the Spec Kit CLI to request confirmation before merging generated files.

For a generated scaffold merge, review overwrite risk and run:

```powershell
uvx --from git+https://github.com/github/spec-kit.git specify init --here
```

If the CLI requires force in the populated directory, use:

```powershell
uvx --from git+https://github.com/github/spec-kit.git specify init --here --force
```
