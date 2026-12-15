param(
  [switch]$Release,
  [switch]$SkipInstall,
  [string]$Device = ""
)

$ErrorActionPreference = 'Stop'

$jdk = (Get-ChildItem "C:\Program Files\Microsoft\jdk*" | Sort-Object Name -Descending | Select-Object -First 1).FullName
if (-not $jdk) { throw "Microsoft JDK 17 not found under C:\Program Files\Microsoft\jdk*" }

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME = (Get-ChildItem "$env:ANDROID_HOME\ndk" | Sort-Object Name -Descending | Select-Object -First 1).FullName
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"

$appDir = Split-Path -Parent $PSScriptRoot
Set-Location $appDir

# Isolate TEMP/TMP inside app folder to avoid Windows AppData\Local\Temp esbuild lock errors
$tmpDir = Join-Path $appDir ".tmp-build"
New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null
$env:TEMP = $tmpDir
$env:TMP = $tmpDir

$buildArgs = @('exec', 'tauri', 'android', 'build', '--apk', '--target', 'aarch64')
if (-not $Release) {
  $buildArgs += '--debug'
}

Write-Host "Building Lemon Feed Android APK..." -ForegroundColor Cyan
& pnpm @buildArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$apkPath = if ($Release) {
  Join-Path $appDir "src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release-unsigned.apk"
} else {
  Join-Path $appDir "src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk"
}

Write-Host "APK ready: $apkPath" -ForegroundColor Green

if (-not $SkipInstall -and -not $Release) {
  $adb = Join-Path $env:ANDROID_HOME "platform-tools\adb.exe"

  # Ensure a device is connected (reuse existing USB/Wi-Fi or auto-connect LAN/Tailscale RMX3085)
  $devicesOut = & $adb devices
  $connected = $devicesOut | Select-String "\tdevice$"
  if (-not $connected) {
    $candidates = if ($Device) { @($Device) } else { @("192.168.1.12:5555", "100.120.61.31:5555") }
    foreach ($target in $candidates) {
      Write-Host "Connecting ADB to $target..." -ForegroundColor Yellow
      & $adb connect $target | Out-Null
      $check = (& $adb devices) | Select-String "\tdevice$"
      if ($check) {
        $Device = $target
        break
      }
    }
  }

  $adbTargetArgs = if ($Device) { @('-s', $Device) } else { @() }

  Write-Host "Installing APK to connected Android device..." -ForegroundColor Cyan
  & $adb @adbTargetArgs install -r $apkPath
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  & $adb @adbTargetArgs shell am start -n stack.lemon.feed.mobile/.MainActivity
  Write-Host "Launched Lemon Feed on device!" -ForegroundColor Green
}
