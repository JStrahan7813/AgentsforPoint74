param(
  [int]$Port = 4723,
  [string]$HostAddress = "127.0.0.1",
  [switch]$RunSmoke
)

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$appiumCliPath = Join-Path $projectRoot "node_modules\appium\build\lib\main.js"

function Invoke-Npx {
  param(
    [string[]]$Arguments
  )

  $output = & npx @Arguments 2>&1 | Out-String
  $exitCode = $LASTEXITCODE

  return [PSCustomObject]@{
    Output = $output
    ExitCode = $exitCode
  }
}

function Invoke-Appium {
  param(
    [string[]]$Arguments
  )

  $stdoutFile = [System.IO.Path]::GetTempFileName()
  $stderrFile = [System.IO.Path]::GetTempFileName()
  $allArgs = @($appiumCliPath) + $Arguments

  try {
    $process = Start-Process -FilePath "node" -ArgumentList $allArgs -NoNewWindow -Wait -PassThru -RedirectStandardOutput $stdoutFile -RedirectStandardError $stderrFile
    $stdout = Get-Content -Path $stdoutFile -Raw -ErrorAction SilentlyContinue
    $stderr = Get-Content -Path $stderrFile -Raw -ErrorAction SilentlyContinue
    $output = ($stdout + [Environment]::NewLine + $stderr).Trim()
    $exitCode = $process.ExitCode
  } finally {
    Remove-Item -Path $stdoutFile -ErrorAction SilentlyContinue
    Remove-Item -Path $stderrFile -ErrorAction SilentlyContinue
  }

  return [PSCustomObject]@{
    Output = $output
    ExitCode = $exitCode
  }
}

function Test-AppiumReady {
  param(
    [string]$HostAddress,
    [int]$Port
  )

  try {
    $response = Invoke-RestMethod -Uri "http://$HostAddress`:$Port/status" -Method Get -TimeoutSec 2
    return $null -ne $response
  } catch {
    return $false
  }
}

function Wait-AppiumReady {
  param(
    [string]$HostAddress,
    [int]$Port,
    [int]$TimeoutSeconds = 30
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    if (Test-AppiumReady -HostAddress $HostAddress -Port $Port) {
      return $true
    }
    Start-Sleep -Milliseconds 500
  }

  return $false
}

Write-Host "Checking Appium prerequisites..."

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "node is not available. Install Node.js first."
}

if (-not (Test-Path $appiumCliPath)) {
  throw "Local Appium CLI not found at $appiumCliPath. Run npm install first."
}

# Ensure Windows driver is installed for Appium 2.x
$driverList = Invoke-Appium -Arguments @("driver", "list", "--installed")
if ($driverList.ExitCode -ne 0) {
  throw "Unable to query Appium drivers.`n$($driverList.Output)"
}

$installedDrivers = $driverList.Output
if ($installedDrivers -notmatch "windows") {
  Write-Host "Installing Appium Windows driver..."
  $installDriver = Invoke-Appium -Arguments @("driver", "install", "windows@2.12.32")
  if ($installDriver.ExitCode -ne 0) {
    throw "Failed to install Appium Windows driver.`n$($installDriver.Output)"
  }
}

if (Test-AppiumReady -HostAddress $HostAddress -Port $Port) {
  Write-Host "Appium already running at http://$HostAddress`:$Port"
} else {
  Write-Host "Starting Appium server on http://$HostAddress`:$Port"

  $startCommand = "node `"$appiumCliPath`" --address $HostAddress --port $Port"
  Start-Process -FilePath "powershell" -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $startCommand) -WindowStyle Normal | Out-Null

  if (-not (Wait-AppiumReady -HostAddress $HostAddress -Port $Port -TimeoutSeconds 40)) {
    throw "Appium did not become ready on http://$HostAddress`:$Port"
  }

  Write-Host "Appium is ready."
}

if ($RunSmoke) {
  Write-Host "Running desktop smoke test..."
  npm run desktop:rw:smoke

  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
}
