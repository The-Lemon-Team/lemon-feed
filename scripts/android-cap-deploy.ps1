param(
  [switch]$Release,
  [switch]$SkipInstall,
  [string]$DeviceSerial = ''
)

$ErrorActionPreference = 'Stop'
$appDir = Split-Path -Parent $PSScriptRoot
$sharedScript = Resolve-Path (Join-Path $appDir '..\..\..\lemon-universal\packages\mobile-shell\scripts\build-capacitor-apk.ps1')

$params = @{
  AppDir       = $appDir
  AppId        = 'stack.lemon.feed.mobile'
  BuildCommand = 'pnpm run build:mobile'
  ApkOutName   = if ($Release) { 'lemon-feed-release-unsigned.apk' } else { 'lemon-feed-debug.apk' }
  Release      = [bool]$Release
  Install      = (-not $SkipInstall -and -not $Release)
}
if ($DeviceSerial) { $params.DeviceSerial = $DeviceSerial }

& $sharedScript @params
exit $LASTEXITCODE
