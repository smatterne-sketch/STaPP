# STaPP - one-time setup + APK build (Windows laptop).
# Run from the stapp folder:
#   powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
# Safe to run again: steps that are already done are skipped.
$ErrorActionPreference = 'Stop'

function Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }
function Run {
  param([Parameter(ValueFromRemainingArguments = $true)] $cmd)
  $rest = if ($cmd.Length -gt 1) { $cmd[1..($cmd.Length - 1)] } else { @() }
  & $cmd[0] @rest
  if ($LASTEXITCODE -ne 0) { throw "Mislukt: $($cmd -join ' ')" }
}
# Runs a native command without stopping on stderr output; returns stdout, sets $LASTEXITCODE.
function Quiet {
  param([Parameter(ValueFromRemainingArguments = $true)] $cmd)
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $rest = $cmd[1..($cmd.Length - 1)]; & $cmd[0] @rest 2>$null | Out-String } finally { $ErrorActionPreference = $old }
}
function Eas {
  param([Parameter(ValueFromRemainingArguments = $true)] $a)
  Run npx --yes eas-cli@latest @a
}

Step "1/6 Node.js controleren"
$major = [int]((node -v).TrimStart('v').Split('.')[0])
if ($major -lt 22) {
  Write-Host "Je hebt Node $major. Installeer Node 22 LTS of nieuwer via https://nodejs.org en start opnieuw." -ForegroundColor Red
  exit 1
}

Step "2/6 Pakketten installeren"
if (Get-Command bun -ErrorAction SilentlyContinue) { Run bun install } else { Run npm install }

Step "3/6 Inloggen bij Expo (gratis account, maak er een op expo.dev als je er nog geen hebt)"
$null = Quiet npx --yes eas-cli@latest whoami
if ($LASTEXITCODE -ne 0) { Eas login }

Step "4/6 Project koppelen aan Expo"
$app = Get-Content app.json -Raw | ConvertFrom-Json
if (-not $app.expo.extra.eas.projectId) {
  Eas init
  Eas update:configure
  git add app.json
  git commit -m "Link STaPP to EAS project" | Out-Null
  git push
} else {
  Write-Host "Al gekoppeld (projectId $($app.expo.extra.eas.projectId))."
}

Step "5/6 Supabase-gegevens (Supabase > Project Settings > API)"
$list = Quiet npx --yes eas-cli@latest env:list --environment preview
if ($list -notmatch 'EXPO_PUBLIC_SUPABASE_URL') {
  $url = Read-Host "Plak de Project URL (https://....supabase.co)"
  $key = Read-Host "Plak de Publishable key (sb_publishable_...)"
  foreach ($envName in 'preview', 'production', 'development') {
    Eas env:set --environment $envName --name EXPO_PUBLIC_SUPABASE_URL --value $url --visibility plaintext --non-interactive
    Eas env:set --environment $envName --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value $key --visibility plaintext --non-interactive
  }
} else {
  Write-Host "Supabase-gegevens staan al in Expo."
}

Step "6/6 APK bouwen in de cloud (duurt 10-20 minuten)"
Eas build --platform android --profile preview

Write-Host "`nKLAAR! Kopieer de expo.dev-link hierboven en stuur hem via WhatsApp naar de kinderen." -ForegroundColor Green
Write-Host "Op hun gsm: link openen > Installeren > 'Onbekende apps toestaan' voor Chrome > Toch installeren." -ForegroundColor Green
