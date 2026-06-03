# Runbook

## Prerequisites

- Node.js with npm
- PostgreSQL
- PowerShell

## Local Setup

```powershell
cd C:\Users\258746\Desktop\mono_table_app
npm install
Copy-Item .env.example .env
```

Edit `.env` if your PostgreSQL user, password, host, port, or database name differs.

The current API contract does not use a namespace filter. Registry and event list requests can be called directly.

## Starting PostgreSQL

Use your local PostgreSQL installation. On many Windows installations, PostgreSQL runs as a Windows service.

```powershell
Get-Service *postgres*
Start-Service postgresql-x64-16
```

Use the actual service name shown on your machine.

## Creating Database

```powershell
createdb mono_table_app
```

If `createdb` is not on PATH, use `psql` or pgAdmin to create a database named `mono_table_app`.

## Running Migrations

```powershell
npm run db:migrate
```

This applies `migrations/001_init.sql`.

## Running Seeds

```powershell
npm run db:seed
```

This applies `seeds/seed.sql`.

## Resetting Local App Tables

```powershell
npm run db:reset
```

This drops and recreates only:

- `item_events`
- `items`
- `registries`

It then applies seed data.

## Starting App

```powershell
npm run dev
```

For production-style local run:

```powershell
npm run build
npm start
```

## Testing Health Endpoint

```powershell
curl.exe http://localhost:3000/health
```

Expected:

```json
{"status":"ok"}
```

## Opening Swagger UI

Open this URL in the browser:

[http://localhost:3000/api-docs](http://localhost:3000/api-docs)

The Swagger UI loads the OpenAPI document from:

[http://localhost:3000/openapi.json](http://localhost:3000/openapi.json)

Use the **Try it out** buttons in Swagger UI to run requests. Health and catalog APIs work without PostgreSQL. Registry, item, publish, and event APIs need PostgreSQL migrated and seeded first.

## Running Tests

```powershell
npm test
```

Run the compiler:

```powershell
npm run build
```

## Sample API Workflow

List registries:

Open Swagger UI:

```powershell
curl.exe http://localhost:3000/api-docs
curl.exe http://localhost:3000/openapi.json
```

```powershell
curl.exe "http://localhost:3000/api/registries"
```

Create an agent item:

```powershell
curl.exe -X POST http://localhost:3000/api/items `
  -H "Content-Type: application/json" `
  -d "{\"name\":\"New IDP Agent\",\"description\":\"Extracts fields from documents.\",\"type\":\"agent\",\"sub_type\":\"idp_agent\",\"registry_id\":\"reg_default\",\"config\":{\"schema_ids\":[\"insurance_claim_schema\"],\"model_id\":\"claude-haiku-4-5\"},\"dependencies\":[]}"
```

Get an item:

```powershell
curl.exe http://localhost:3000/api/items/idp_agent_a3f9/1
```

Publish an item:

```powershell
curl.exe -X POST http://localhost:3000/api/items/idp_agent_a3f9/1/publish `
  -H "Content-Type: application/json" `
  -d "{\"user_id\":\"beta_user\"}"
```

Create from published version:

```powershell
curl.exe -X POST http://localhost:3000/api/items/idp_agent_a3f9/1 `
  -H "Content-Type: application/json" `
  -d "{\"registry_id\":\"reg_insurance\",\"author\":\"beta_user\"}"
```

Update created draft version:

```powershell
curl.exe -X PATCH http://localhost:3000/api/items/idp_agent_a3f9/2 `
  -H "Content-Type: application/json" `
  -d "{\"description\":\"Updated draft description.\"}"
```

List item events:

```powershell
curl.exe "http://localhost:3000/api/item-events"
```

Mark event read:

```powershell
curl.exe -X PATCH http://localhost:3000/api/item-events/<event_id>
```

List catalog files through APIs:

```powershell
curl.exe http://localhost:3000/api/catalog/agents
curl.exe http://localhost:3000/api/catalog/connectors
curl.exe http://localhost:3000/api/catalog/provider-models
```

## Troubleshooting

- `npm` not found: install Node.js from the official Node distribution and reopen PowerShell.
- database connection error: verify `DATABASE_URL` in `.env`.
- `pgcrypto` permission error: run migration with a PostgreSQL user that can create extensions.
- duplicate seed rows: run `npm run db:reset` instead of `npm run db:seed`.
- publish stays `PUBLISHING`: check server logs for background validation errors.

## Manual Run Without Agents

Use the commands in this runbook from PowerShell. No Codex or Claude agent is required once dependencies and PostgreSQL are available.

## Continue With Codex

Ask Codex to read:

- `KT/Handoff.md`
- `Agents.md`
- `Readme.md`

Then ask it to run build/tests or implement the next feature.

## Continue With Claude

Give Claude:

- the folder path
- `KT/Handoff.md`
- the warning not to create legacy tables
- the requirement to preserve exact SQL names

## Out Of Scope

`GET /api/item-events/stream` is not implemented. It is documented as out of scope for this build.
