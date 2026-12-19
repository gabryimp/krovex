<#
.SYNOPSIS
  Local Authenticode signing helper for Krovex binaries (Krovex.Helper.exe and NSIS installer).
  Supports a commercial OV/EV .pfx certificate or creating a local self-signed dev test cert.

.EXAMPLE
  # Create a local self-signed test certificate (dev testing only):
  .\scripts\sign-local.ps1 -CreateDevCert

  # Sign Krovex.Helper.exe with a commercial .pfx certificate:
  .\scripts\sign-local.ps1 -FilePath ".\apps\helper\bin\Release\net8.0-windows\publish\Krovex.Helper.exe" -PfxPath "C:\certs\krovex.pfx" -PfxPassword "secret"
#>
param(
  [switch]$CreateDevCert,
  [string]$FilePath,
  [string]$PfxPath,
  [string]$PfxPassword,
  [string]$TimestampUrl = "http://timestamp.digicert.com"
)

$ErrorActionPreference = "Stop"

if ($CreateDevCert) {
  $cert = New-SelfSignedCertificate `
    -Type CodeSigningCert `
    -Subject "CN=Krovex Dev Local Signing" `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -NotAfter (Get-Date).AddYears(2)
  Write-Host "Created local dev code-signing cert. Thumbprint: $($cert.Thumbprint)" -ForegroundColor Green
  Write-Host "Note: Self-signed certs are for local testing only and will NOT bypass Windows SmartScreen for customers." -ForegroundColor Yellow
  exit 0
}

if (-not $FilePath -or -not (Test-Path $FilePath)) {
  throw "Please pass a valid -FilePath to sign."
}

$signtool = Get-Command signtool.exe -ErrorAction SilentlyContinue
if (-not $signtool) {
  $sdkBin = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
  if ($sdkBin) { $signtoolPath = $sdkBin.FullName } else { throw "signtool.exe not found. Install Windows 10/11 SDK." }
} else {
  $signtoolPath = $signtool.Source
}

if ($PfxPath) {
  & $signtoolPath sign /fd SHA256 /tr $TimestampUrl /td SHA256 /f $PfxPath /p $PfxPassword $FilePath
} else {
  & $signtoolPath sign /fd SHA256 /tr $TimestampUrl /td SHA256 /n "Krovex Dev Local Signing" $FilePath
}

Write-Host "`nVerifying signature..." -ForegroundColor Cyan
Get-AuthenticodeSignature $FilePath | Format-List Status, SignerCertificate, TimeStamperCertificate
