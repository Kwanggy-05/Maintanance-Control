param([switch]$Rebuild)

$ErrorActionPreference = 'Stop'

$backendRoot = 'C:\backend'
$frontendRoot = 'C:\starter-next-ts 2\starter-next-ts'
$workspaceRoot = 'C:\starter-next-ts 2'
$logsDir = Join-Path $workspaceRoot '.clean-instance\logs'
$uploadsDir = Join-Path $backendRoot 'uploads-fresh'
$targetDb = 'servicedc_fresh'
$backendPort = 3002
$frontendPort = 8085

New-Item -ItemType Directory -Force -Path $logsDir, $uploadsDir | Out-Null

function Test-PortListening([int]$Port) {
  return [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

function Wait-PortListening([int]$Port, [int]$TimeoutSeconds = 60) {
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    if (Test-PortListening $Port) { return $true }
    Start-Sleep -Milliseconds 500
  }
  return $false
}

$envFile = Join-Path $backendRoot '.env'
$backendEnv = @{}
foreach ($line in Get-Content -LiteralPath $envFile) {
  $trimmed = $line.Trim()
  if ($trimmed.Length -eq 0 -or $trimmed.StartsWith('#')) { continue }
  $idx = $trimmed.IndexOf('=')
  if ($idx -lt 1) { continue }
  $key = $trimmed.Substring(0, $idx).Trim()
  $value = $trimmed.Substring($idx + 1).Trim()
  if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
    $value = $value.Substring(1, $value.Length - 2)
  }
  $backendEnv[$key] = $value
}

if ($backendEnv.ContainsKey('DATABASE_URL') -and -not [string]::IsNullOrWhiteSpace($backendEnv['DATABASE_URL'])) {
  $backendEnv['DATABASE_URL'] = $backendEnv['DATABASE_URL'] -replace '^(.*/)[^/?]+(\?.*)?$', ('${1}' + $targetDb + '${2}')
}

if (-not (Test-PortListening $backendPort)) {
  foreach ($key in $backendEnv.Keys) {
    [Environment]::SetEnvironmentVariable($key, $backendEnv[$key], 'Process')
  }
  [Environment]::SetEnvironmentVariable('PORT', "$backendPort", 'Process')
  [Environment]::SetEnvironmentVariable('DB_NAME', $targetDb, 'Process')
  [Environment]::SetEnvironmentVariable('UPLOAD_DIR', $uploadsDir, 'Process')
  [Environment]::SetEnvironmentVariable('HOST', '127.0.0.1', 'Process')
  [Environment]::SetEnvironmentVariable('SESSION_COOKIE', 'mc_session_clean', 'Process')

  $bun = Join-Path $env:APPDATA 'npm\node_modules\bun\bin\bun.exe'
  if (-not (Test-Path -LiteralPath $bun)) {
    $bun = (Get-Command bun.cmd -ErrorAction Stop).Source
  }
  $out = Join-Path $logsDir 'backend.out.log'
  $err = Join-Path $logsDir 'backend.err.log'
  Remove-Item -LiteralPath $out, $err -ErrorAction SilentlyContinue
  Start-Process -FilePath $bun -ArgumentList @('src/index.ts') -WorkingDirectory $backendRoot `
    -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden | Out-Null
  if (-not (Wait-PortListening $backendPort 30)) {
    throw "Backend did not start on port $backendPort. See $err"
  }
  Write-Host "Backend started on 127.0.0.1:$backendPort"
} else {
  Write-Host "Backend already listening on port $backendPort"
}

foreach ($key in $backendEnv.Keys) {
  Remove-Item -Path "Env:$key" -ErrorAction SilentlyContinue
}

[Environment]::SetEnvironmentVariable('NEXT_DIST_DIR', '.next-fresh', 'Process')
[Environment]::SetEnvironmentVariable('API_INTERNAL_URL', "http://localhost:$backendPort", 'Process')
[Environment]::SetEnvironmentVariable('NEXT_PUBLIC_CLEAN_INSTANCE', '1', 'Process')

$node = (Get-Command node -ErrorAction Stop).Source
$nextBin = Join-Path $frontendRoot 'node_modules\next\dist\bin\next'
$buildId = Join-Path $frontendRoot '.next-fresh\BUILD_ID'

if ($Rebuild -and (Test-PortListening $frontendPort)) {
  $connections = Get-NetTCPConnection -State Listen -LocalPort $frontendPort -ErrorAction SilentlyContinue
  foreach ($processId in ($connections | Select-Object -ExpandProperty OwningProcess -Unique)) {
    Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
    Write-Host "Stopped frontend process $processId for rebuild"
  }
  Start-Sleep -Milliseconds 500
}

if ($Rebuild -or -not (Test-Path -LiteralPath $buildId)) {
  Write-Host 'Building clean frontend (.next-fresh)...'
  Push-Location $frontendRoot
  try {
    & $node $nextBin build
    if ($LASTEXITCODE -ne 0) { throw "next build failed with exit code $LASTEXITCODE" }
  } finally {
    Pop-Location
  }
  if (-not (Test-Path -LiteralPath $buildId)) { throw 'Build finished without .next-fresh\BUILD_ID' }
} else {
  Write-Host 'Clean frontend build already exists (.next-fresh)'
}

if (-not (Test-PortListening $frontendPort)) {
  $out = Join-Path $logsDir 'frontend.out.log'
  $err = Join-Path $logsDir 'frontend.err.log'
  Remove-Item -LiteralPath $out, $err -ErrorAction SilentlyContinue
  Start-Process -FilePath $node -ArgumentList @('node_modules\next\dist\bin\next', 'start', '-p', "$frontendPort", '--hostname', '0.0.0.0') -WorkingDirectory $frontendRoot `
    -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden | Out-Null
  if (-not (Wait-PortListening $frontendPort 60)) {
    throw "Frontend did not start on port $frontendPort. See $err"
  }
  Write-Host "Frontend started on 0.0.0.0:$frontendPort"
} else {
  Write-Host "Frontend already listening on port $frontendPort"
}

Write-Host ''
Write-Host 'Clean instance is ready:'
Write-Host "  Local: http://localhost:$frontendPort"
$ips = Get-NetIPConfiguration |
  Where-Object { $_.IPv4Address -and $_.IPv4DefaultGateway } |
  ForEach-Object { $_.IPv4Address.IPAddress } |
  Where-Object { $_ -notlike '127.*' -and $_ -notlike '169.254.*' } |
  Select-Object -Unique
foreach ($ip in $ips) {
  Write-Host "  LAN:   http://${ip}:$frontendPort"
}
Write-Host '  Login: admin / 1234'
