# STaPP - push an over-the-air update to all phones (no reinstall needed).
# Usage: powershell -ExecutionPolicy Bypass -File scripts\update.ps1 "wat er veranderd is"
# Kids get it automatically: open the app, close it, open again.
# NOTE: only for code/design changes. New native packages or app.json permission changes need a new APK (build-apk.ps1).
param([string]$Message = "STaPP update")
$ErrorActionPreference = 'Stop'
# Stop if there are local changes or the pull fails, so we never publish old code.
$dirty = git status --porcelain --untracked-files=no
if ($dirty) {
  Write-Host "Er zijn lokale wijzigingen:`n$dirty`nGooi ze weg met: git restore ." -ForegroundColor Red
  exit 1
}
git pull --ff-only
if ($LASTEXITCODE -ne 0) { Write-Host "git pull mislukt, update NIET verstuurd." -ForegroundColor Red; exit 1 }
Write-Host "Code is up-to-date: $(git log -1 --oneline)" -ForegroundColor Cyan
if (Get-Command bun -ErrorAction SilentlyContinue) { bun install } else { npm.cmd install }
npx.cmd --yes eas-cli@latest update --channel preview --environment preview --message $Message
if ($LASTEXITCODE -ne 0) { throw "Update mislukt" }
Write-Host "Update verstuurd! De kinderen krijgen hem de volgende keer dat ze de app (2x) openen." -ForegroundColor Green
