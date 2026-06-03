$ErrorActionPreference = "Stop"

$dbContainer = "itemregistry-db"
$apiContainer = "itemregistry-api"
$networkName = "itemregistry-net"

if (-not (Get-Command podman -ErrorAction SilentlyContinue)) {
  throw "Podman is required but was not found on PATH."
}

podman rm -f $apiContainer 2>$null | Out-Null
podman rm -f $dbContainer 2>$null | Out-Null

podman network rm $networkName 2>$null | Out-Null

Write-Host "Podman containers stopped. Named volume itemregistry-pgdata was preserved."
