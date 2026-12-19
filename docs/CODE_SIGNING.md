# Krovex — Windows Authenticode Code Signing Guide

Without a valid Authenticode signature, Windows Defender SmartScreen shows an **"Unknown publisher"** warning and some antivirus engines flag elevated helpers.

## Recommended Option: Azure Trusted Signing (Best Cost & Instant SmartScreen Trust)
Microsoft **Azure Trusted Signing** (~$9.99/month) provides cloud HSM-backed Authenticode certificates that build SmartScreen reputation almost immediately and integrate directly with GitHub Actions (already configured in `.github/workflows/release.yml`).

### Required GitHub Repository Secrets (Azure Trusted Signing)
| Secret | Description |
| :--- | :--- |
| `AZURE_TENANT_ID` | Microsoft Entra ID Tenant ID |
| `AZURE_CLIENT_ID` | Service Principal App ID with *Trusted Signing Certificate Profile Signer* role |
| `AZURE_CLIENT_SECRET` | Service Principal secret |
| `AZURE_SIGNING_ENDPOINT` | Regional endpoint (e.g. `https://weu.codesigning.azure.net`) |
| `AZURE_SIGNING_ACCOUNT` | Trusted Signing Account name |
| `AZURE_CERT_PROFILE` | Public Trust Certificate Profile name |

## Alternative Option: Traditional OV / EV Certificate (`.pfx` / HSM)
Set these two GitHub Secrets if using an OV `.pfx` certificate with `electron-builder`:
- `WIN_CSC_LINK`: Base64-encoded `.pfx` file
- `WIN_CSC_KEY_PASSWORD`: Certificate password

## Local Testing (Free)
You can verify the signing flow locally using a self-signed certificate:
```powershell
.\scripts\sign-local.ps1 -CreateDevCert
.\scripts\sign-local.ps1 -FilePath ".\apps\helper\bin\Debug\net8.0-windows\Krovex.Helper.exe"
```
*(Self-signed certificates are strictly for local testing — never ship self-signed builds to customers.)*
