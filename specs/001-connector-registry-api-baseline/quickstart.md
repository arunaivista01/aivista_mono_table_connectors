# Quickstart: Connector Registry API Baseline

## Manual Run

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
npm run db:reset
npm run dev
```

## Manual Smoke Checks

With the app running at `http://localhost:3000`, verify the connector-only baseline:

```powershell
curl.exe http://localhost:3000/health
curl.exe http://localhost:3000/api/catalog/connectors
curl.exe http://localhost:3000/openapi.json
```

Open Swagger UI:

```powershell
Start-Process http://localhost:3000/api-docs
```

## Removed Route Checks

These routes are intentionally removed and should return 404:

```powershell
curl.exe http://localhost:3000/
curl.exe http://localhost:3000/api/catalog/agents
curl.exe http://localhost:3000/api/catalog/provider-models
curl.exe http://localhost:3000/api/items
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
curl.exe http://localhost:3000/health
curl.exe http://localhost:3000/api/catalog/connectors
curl.exe http://localhost:3000/openapi.json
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
