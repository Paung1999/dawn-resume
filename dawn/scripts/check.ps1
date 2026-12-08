# Runs every check before a commit: the API, web, and mobile typechecks and tests, in that order.
# Stops at the first failure. Run from anywhere:  powershell -File scripts/check.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

$checks = @(
  @{ Name = "API typecheck";    Folder = "api";    Script = "typecheck" },
  @{ Name = "API tests";        Folder = "api";    Script = "test" },
  @{ Name = "Web typecheck";    Folder = "web";    Script = "typecheck" },
  @{ Name = "Web tests";        Folder = "web";    Script = "test" },
  @{ Name = "Mobile typecheck"; Folder = "mobile"; Script = "typecheck" },
  @{ Name = "Mobile tests";     Folder = "mobile"; Script = "test" }
)

$passed = @()
$started = Get-Date

foreach ($check in $checks) {
  Write-Host ""
  Write-Host "==> $($check.Name)" -ForegroundColor Cyan
  Push-Location (Join-Path $root $check.Folder)
  try {
    & npm run --silent $check.Script
    $exitCode = $LASTEXITCODE
  } finally {
    Pop-Location
  }

  if ($exitCode -ne 0) {
    Write-Host ""
    if ($passed.Count -gt 0) { Write-Host "Passed: $($passed -join ', ')" -ForegroundColor Green }
    Write-Host "FAILED: $($check.Name) (npm run $($check.Script) in $($check.Folder), exit code $exitCode)" -ForegroundColor Red
    exit $exitCode
  }
  $passed += $check.Name
}

$seconds = [math]::Round(((Get-Date) - $started).TotalSeconds)
Write-Host ""
Write-Host "All checks passed in $seconds s: $($passed -join ', ')" -ForegroundColor Green
