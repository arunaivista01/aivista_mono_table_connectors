param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]] $NodeArgs
)

$candidatePaths = @(
  "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe",
  "$env:ProgramFiles\nodejs\node.exe",
  "${env:ProgramFiles(x86)}\nodejs\node.exe"
)

$nodePath = $candidatePaths | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if (-not $nodePath) {
  $command = Get-Command node -ErrorAction SilentlyContinue
  if ($command) {
    $nodePath = $command.Source
  }
}

if (-not $nodePath) {
  Write-Error "Node.js executable was not found."
  exit 1
}

& $nodePath @NodeArgs
exit $LASTEXITCODE
