# Quickstart: Connector Registry API Baseline

## Manual Run

```powershell
cd C:\Users\258746\Desktop\aivista_mono_table_connectors_fastapi
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 3000 --reload
```

Set `AUTO_MIGRATE=true` when PostgreSQL is configured and the app should create missing tables automatically.

## Smoke Checks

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

```powershell
curl.exe http://localhost:3000/
curl.exe http://localhost:3000/api/catalog/agents
curl.exe http://localhost:3000/api/catalog/provider-models
curl.exe http://localhost:3000/api/items
```

## Build And Test

```powershell
ruff check .
pytest
```

## Podman

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-up.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/podman-down.ps1
```
