# Krovex Client-Side Licensing & Anti-Tamper Design

## What Krovex Protects Against
1. **No hardcoded secrets in the client**: All license key hashing (`SERVER_PEPPER`), JWT signing (Ed25519 private key), and payment webhooks live strictly on `apps/api`.
2. **Encrypted token storage**: Refresh and access tokens are encrypted at rest via Electron `safeStorage` (Windows DPAPI).
3. **Rotating refresh tokens with reuse detection**: Copying a `license-vault.json` or replaying an old refresh token revokes the entire token family on the server.
4. **Hardware binding (HWID)**: Computed in `Krovex.Helper.exe` from `MachineGuid`, CPU string, motherboard BIOS metadata, and machine name, then hashed with SHA-256 and peppered server-side.
5. **72-hour offline grace & clock-rollback check**: Allows offline play for up to 72 hours while detecting backwards clock tampering (`>10 min` rollback forces online re-validation).
6. **Release hardening (Module 12)**: Authenticode code signing of both Electron and `Krovex.Helper.exe`, ASAR packaging + integrity verification, and debugger attachment check in release builds.

## What Client-Side Anti-Tamper Does NOT Guarantee
No client-side binary running on a user-controlled PC is 100% uncrackable. The goal is to make casual sharing and piracy inconvenient while keeping zero false-positives with Windows Defender and game anti-cheats (EAC, BattlEye, Vanguard). Server-side features (Krovex Route WireGuard provisioning, updates, cloud sync) remain strictly gated on the backend.
