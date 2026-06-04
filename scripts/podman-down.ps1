$ErrorActionPreference = "Stop"

$dbContainer = if ($env:ITEMREGISTRY_DB_CONTAINER) { $env:ITEMREGISTRY_DB_CONTAINER } else { "itemregistry-db" }
$apiContainer = if ($env:ITEMREGISTRY_API_CONTAINER) { $env:ITEMREGISTRY_API_CONTAINER } else { "itemregistry-api" }
$networkName = if ($env:ITEMREGISTRY_NETWORK) { $env:ITEMREGISTRY_NETWORK } else { "itemregistry-net" }
$dbVolume = if ($env:ITEMREGISTRY_DB_VOLUME) { $env:ITEMREGISTRY_DB_VOLUME } else { "itemregistry-pgdata" }

if (-not (Get-Command podman -ErrorAction SilentlyContinue)) {
  throw "Podman is required but was not found on PATH."
}

podman rm -f $apiContainer 2>$null | Out-Null
podman rm -f $dbContainer 2>$null | Out-Null

podman network rm $networkName 2>$null | Out-Null

Write-Host "Podman containers stopped. Named volume $dbVolume was preserved."
