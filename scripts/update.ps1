# STaPP - push an over-the-air update to all phones (no reinstall needed).
# Usage: powershell -ExecutionPolicy Bypass -File scripts\update.ps1 "wat er veranderd is"
# Kids get it automatically: open the app, close it, open again.
# NOTE: only for code/design changes. New native packages or app.json permission changes need a new APK (build-apk.ps1).
param([string]$Message = "STaPP update")
$ErrorActionPreference = 'Stop'
git pull
if (Get-Command bun -ErrorAction SilentlyContinue) { bun install } else { npm.cmd install }
npx.cmd --yes eas-cli@latest update --channel preview --environment preview --message $Message
if ($LASTEXITCODE -ne 0) { throw "Update mislukt" }
Write-Host "Update verstuurd! De kinderen krijgen hem de volgende keer dat ze de app (2x) openen." -ForegroundColor Green
