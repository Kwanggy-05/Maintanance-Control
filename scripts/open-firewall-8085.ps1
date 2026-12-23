$ErrorActionPreference = 'Stop'

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Error 'Run this script in PowerShell as Administrator (Run as administrator).'
  exit 1
}

$ruleName = 'Maintenance Control Clean 8085'
$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "Firewall rule already exists: $ruleName"
  exit 0
}

New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort 8085 `
  -Action Allow -Profile Any -RemoteAddress LocalSubnet | Out-Null
Write-Host "Firewall rule created: $ruleName (inbound TCP 8085 from LocalSubnet)"
