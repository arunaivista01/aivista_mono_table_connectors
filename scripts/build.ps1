$ErrorActionPreference = "Stop"

$workspace = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")
$dist = Join-Path $workspace "dist"

if (Test-Path -LiteralPath $dist) {
  $resolvedDist = Resolve-Path -LiteralPath $dist
  if (-not $resolvedDist.Path.StartsWith($workspace.Path, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to remove path outside workspace: $($resolvedDist.Path)"
  }
  Remove-Item -LiteralPath $resolvedDist.Path -Recurse -Force
}

& (Join-Path $PSScriptRoot "run-node.ps1") node_modules/typescript/bin/tsc -p tsconfig.json
