param(
    [string]$ApiContainer = "aivista-connectors-api",
    [string]$DbContainer = "aivista-connectors-postgres"
)

$ErrorActionPreference = "Stop"

foreach ($name in @($ApiContainer, $DbContainer)) {
    $exists = podman ps -a --format "{{.Names}}" | Select-String -SimpleMatch $name
    if ($exists) {
        podman rm -f $name | Out-Null
    }
}

Write-Host "Connector API Podman containers stopped."
