# Krovex — Final Security, Safety & Legal Audit (Module 13)

## 1. Threat Model (STRIDE Summary)
| Surface | Threat | Mitigation Implemented | Pre-Launch Action |
| :--- | :--- | :--- | :--- |
| **Desktop Renderer** | XSS / RCE via Electron | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP, `will-navigate` & `setWindowOpenHandler` blocked | Keep Electron updated; audit deps (`pnpm audit`) |
| **Helper Named Pipe** | Local privilege escalation | Per-session random pipe name + 32-byte token verified via `CryptographicOperations.FixedTimeEquals` + ACL restricted | In signed release builds, verify Authenticode signature of calling Electron binary |
| **Licensing API** | Key brute-force / token replay | Rate limiting (`@fastify/rate-limit`), key checksum, HMAC-SHA256 hashed keys, rotating refresh tokens with reuse family revocation, Ed25519 JWT | Deploy behind Cloudflare/reverse proxy with Redis rate-limit store |
| **Paddle Webhooks** | Spoofed payment / replay | `Paddle-Signature` HMAC-SHA256 + 5-min timestamp window + `WebhookEvent` idempotency table | Rotate webhook secret if exposed; monitor refund auto-revocations |
| **Admin API & Panel** | Unauthorized key generation | Dual factor: `x-admin-secret` + RFC 6238 2FA TOTP (`verifyTotpCode`) + AuditLog | Restrict `/v1/admin/*` by VPN/IP allowlist in production |
| **Cleaner** | Arbitrary file deletion | Strict whitelisted roots + `isStrictlyInside()` path check + symlink skip + Dry-Run mode | Never accept arbitrary paths from renderer |

## 2. OS Safety & Reversibility Verification
- Every tweak in `tweaks.catalog.json` has been reviewed: **no tweak modifies Windows Defender, Windows Update core services, boot configuration (`bcdedit`), or kernel drivers**.
- `TweakEngine` creates a Windows System Restore Point (once per session) and saves exact previous values encrypted with **DPAPI** before applying any change.
- **VM Test Matrix before public launch:**
  - Windows 10 22H2 (Build 19045) + Windows 11 23H2/24H2 (snapshot before/after)
  - Desktop vs Laptop (verify `Laptop` boost preset does not force High Performance on battery)
  - NVIDIA (`nvidia-smi`), AMD, and Intel iGPU fallback telemetry

## 3. Anti-Cheat Compatibility Review (EAC, BattlEye, Vanguard)
- **Zero DLL injection** — verified.
- **Zero game memory read/write** — verified.
- **Zero DirectX/Vulkan overlay hooks** — verified.
- **Zero kernel driver installation** (for Core optimizer) — verified.
- Process priority is capped at `High` (never `RealTime`) and fails gracefully if an anti-cheat blocks `PriorityClass` changes.

## 4. Legal & Commercial Launch Checklist (Italy / EU)
- [ ] Verify trademark availability for **"Krovex"** on EUIPO & UIBM before branding spend.
- [ ] Open Partita IVA / company entity and complete Paddle Merchant of Record onboarding.
- [ ] Have a lawyer review the drafts in `apps/web/src/app/legal/page.tsx` (ToS, GDPR Privacy Policy, 14-day EU withdrawal terms).
- [ ] Purchase OV or EV Authenticode Code Signing Certificate (Azure Trusted Signing / DigiCert / Sectigo) to avoid SmartScreen warnings.
- [ ] Run a 20–30 user closed Discord beta before opening public sales.
