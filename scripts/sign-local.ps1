<#
.SYNOPSIS
  Local Authenticode signing helper for Krovex binaries (Krovex.Helper.exe and NSIS installer).
  Supports a commercial OV/EV .pfx certificate or a local self-signed dev test cert ("Krovex Di Gabriele Impalà").

.EXAMPLE
  # Create a local self-signed test certificate (dev testing only):
  .\scripts\sign-local.ps1 -CreateDevCert

  # Sign Krovex.Helper.exe and Krovex-Setup-0.1.0.exe with the local dev cert:
  .\scripts\sign-local.ps1 -SignAll

  # Sign with a commercial .pfx certificate:
  .\scripts\sign-local.ps1 -FilePath ".\apps\desktop\dist-installer\Krovex-Setup-0.1.0.exe" -PfxPath "C:\certs\krovex.pfx" -PfxPassword "secret"
#>
param(
  [switch]$CreateDevCert,
  [switch]$SignAll,
  [string]$FilePath,
  [string]$SubjectName = "Krovex Di Gabriele Impalà",
  [string]$PfxPath,
  [string]$PfxPassword,
  [string]$TimestampUrl = "http://timestamp.digicert.com"
)

$ErrorActionPreference = "Stop"

function Get-OrCreateDevCert {
  $existing = Get-ChildItem "Cert:\CurrentUser\My" -CodeSigningCert |
    Where-Object { $_.Subject -eq "CN=$SubjectName" } |
    Sort-Object NotAfter -Descending |
    Select-Object -First 1
  if ($existing) { return $existing }

  $cert = New-SelfSignedCertificate `
    -Type CodeSigningCert `
    -Subject "CN=$SubjectName" `
    -FriendlyName $SubjectName `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -NotAfter (Get-Date).AddYears(3)
  Write-Host "Created local dev code-signing cert ($SubjectName). Thumbprint: $($cert.Thumbprint)" -ForegroundColor Green
  Write-Host "Note: Self-signed certs are for local testing only and will NOT remove Windows SmartScreen on other PCs." -ForegroundColor Yellow
  return $cert
}

function Sign-TargetFile([string]$Target) {
  if (-not (Test-Path $Target)) {
    Write-Warning "File not found, skipping: $Target"
    return
  }

  $signtool = Get-Command signtool.exe -ErrorAction SilentlyContinue
  $signtoolPath = $null
  if ($signtool) {
    $signtoolPath = $signtool.Source
  } else {
    $sdkBin = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe" -ErrorAction SilentlyContinue |
      Sort-Object FullName -Descending | Select-Object -First 1
    if ($sdkBin) { $signtoolPath = $sdkBin.FullName }
  }

  if ($signtoolPath) {
    if ($PfxPath) {
      & $signtoolPath sign /fd SHA256 /tr $TimestampUrl /td SHA256 /f $PfxPath /p $PfxPassword $Target
    } else {
      $cert = Get-OrCreateDevCert
      & $signtoolPath sign /fd SHA256 /tr $TimestampUrl /td SHA256 /sha1 $cert.Thumbprint $Target
    }
  } else {
    if ($PfxPath) {
      $secPwd = ConvertTo-SecureString $PfxPassword -AsPlainText -Force
      $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($PfxPath, $secPwd)
    } else {
      $cert = Get-OrCreateDevCert
    }
    Set-AuthenticodeSignature -FilePath $Target -Certificate $cert -HashAlgorithm SHA256 -TimestampServer $TimestampUrl | Out-Null
  }

  $sig = Get-AuthenticodeSignature $Target
  Write-Host "Signed: $Target" -ForegroundColor Green
  Write-Host "  Signer : $($sig.SignerCertificate.Subject)"
  Write-Host "  Status : $($sig.Status)"
}

if ($CreateDevCert) {
  $c = Get-OrCreateDevCert
  Write-Host "Ready cert thumbprint: $($c.Thumbprint)" -ForegroundColor Cyan
  exit 0
}

if ($SignAll) {
  $repoRoot = Split-Path -Parent $PSScriptRoot
  $targets = @(
    (Join-Path $repoRoot "apps\helper\bin\Release\net8.0-windows\publish\Krovex.Helper.exe"),
    (Join-Path $repoRoot "apps\desktop\resources\helper\Krovex.Helper.exe"),
    (Join-Path $repoRoot "apps\desktop\dist-installer\Krovex-Setup-0.1.0.exe")
  )
  foreach ($t in $targets) {
    Sign-TargetFile $t
  }
  exit 0
}

if (-not $FilePath -or -not (Test-Path $FilePath)) {
  throw "Please pass a valid -FilePath or use -SignAll."
}

Sign-TargetFile $FilePath
