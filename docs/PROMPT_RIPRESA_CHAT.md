# Prompt di Ripresa Chat & Tutorial Passo Passo — Krovex

Se hai eliminato la chat precedente e vuoi riprendere subito da dove eravamo rimasti in una **nuova chat**, segui questi 2 step.

---

## 1. Prompt Pronto da Copiare e Incollare nella Nuova Chat

Copia tutto il blocco qui sotto e incollalo come primo messaggio nella nuova chat:

```text
Ciao! Riprendiamo il progetto Krovex (attualmente in standby) nella cartella:
C:\Users\rosag\Desktop\krovex
Repo GitHub: https://github.com/gabryimp/krovex (branch main).

Prima di fare qualsiasi modifica, leggi questi file di stato:
- README.md
- docs/STATO_PROGETTO.md
- docs/GUIDA_OWNER.md

Contesto rapido di dove eravamo rimasti:
- Monorepo completo e pulito: apps/desktop (Electron + React + AppErrorBoundary), apps/helper (.NET 8 + nvapi64.dll ventole NVIDIA + nvidia-smi + MSI/IRQ), apps/api (Fastify + Prisma + Neon PostgreSQL), apps/web (Next.js 14 + /docs 150 schede + /status + /account + /admin), apps/bot (Discord.js completo), packages/shared (105 tweak reversibili DPAPI).
- App Desktop v0.1.0 completa e verificata: 105 tweak, Debloat & Servizi + 15 app Winget + Krovex Start Menu MSI silente (skin Midnight, mai .skin7 plain-text) + Taskbar Gaming Windows 11, Telemetria 1:1 Task Manager (pdh.dll), Startup Apps sincronizzate con Windows (StartupApproved + UWP), Centro Sicurezza/Ripristino/Troubleshoot 1-Click, Chiusura permanente 1-click, PowerShell -EncodedCommand UTF-16LE.
- Video promo pronti: C:\Users\rosag\Desktop\Krovex_Promo_Final_2026.mp4 (master 1080p 60fps) e versione invideo Cinema Grade (link in README.md).
- Vendita manuale su Discord (AUTO_VERIFY_EMAIL=true + Hard Gate licenza attivo).
- Vercel (krovex, https://krovex-tau.vercel.app) è IN PAUSA e Render (krovex-api, https://krovex-api.onrender.com) è SPENTO fino al lancio tra 1-2 mesi.
- Installer Windows firmato localmente (CN=Krovex Di Gabriele Impalà): apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe.
- Comandi locali: pnpm.cmd --filter @krovex/desktop dev:bypass (senza login) e dev:showcase (dry-run sicuro per demo/video). Nota: se è il primo avvio da C:\Users\rosag\Desktop\krovex lancia prima pnpm.cmd install.
- Rispondi sempre in italiano in modo conciso.

Oggi vorrei fare questo: [SCRIVI QUI COSA VUOI FARE]
```

---

## 2. Tutorial Passo Passo per Riprendere Senza Chat

### A. Primo avvio dalla cartella Desktop (`C:\Users\rosag\Desktop\krovex`)
*(Necessario solo la prima volta perché `node_modules` è escluso per tenere il Desktop leggero)*:
```powershell
cd C:\Users\rosag\Desktop\krovex
pnpm.cmd install
pnpm.cmd --filter @krovex/shared build
```

### B. Provare l'app Desktop in locale
```powershell
cd C:\Users\rosag\Desktop\krovex

# Modalità Developer (SENZA login, modifica reale)
pnpm.cmd --filter @krovex/desktop dev:bypass

# Modalità Showcase / Dry-Run (demo e video: simula le modifiche senza scrivere sul PC)
pnpm.cmd --filter @krovex/desktop dev:showcase
```
- Scorciatoie utili:
  - `Ctrl + Shift + K` → apri/chiudi Krovex
  - `Ctrl + Shift + B` → Smart Boost ON/OFF
  - `Ctrl + Shift + O` → Mini HUD animata
  - Click sinistro/destro sull'icona in System Tray → Popover dark-glass animato (con *Chiudi del tutto*).

### C. Provare il sito Web in locale (Landing, `/docs`, `/status`, `/account`, `/admin`)
```powershell
cd C:\Users\rosag\Desktop\krovex
pnpm.cmd --filter @krovex/web dev
```
Poi apri nel browser:
- `http://localhost:3000` (Landing + Simulatore)
- `http://localhost:3000/docs` (Mega Guida 150 schede)
- `http://localhost:3000/status` (Stato Servizi)

### D. Rigenerare l'installer `.exe` dopo eventuali modifiche
```powershell
cd C:\Users\rosag\Desktop\krovex
pnpm.cmd --filter @krovex/shared build
pnpm.cmd --filter @krovex/desktop typecheck
pnpm.cmd --filter @krovex/desktop package:win
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\sign-local.ps1 -SignAll
(Get-FileHash apps\desktop\dist-installer\Krovex-Setup-0.1.0.exe -Algorithm SHA256).Hash
```
*(Copia il nuovo SHA-256 in `apps/web/src/app/download/page.tsx`, `apps/web/src/app/status/page.tsx` e `README.md`, poi fai `git push`.)*

### E. Mettere tutto online al lancio (tra 1–2 mesi)
1. **Render (`krovex-api`):** Dashboard Render → *Settings → Resume Web Service*.
2. **Sicurezza Render:** ruota i segreti (`SERVER_PEPPER`, `ADMIN_API_SECRET`, `ADMIN_PASSWORD`, `ADMIN_TOTP_SECRET`, `BOT_SERVICE_TOKEN`, `JWT_PRIVATE_KEY_PEM`) e imposta `ADMIN_REQUIRE_TOTP=true`.
3. **Vercel (`krovex`):** Dashboard Vercel → *Settings → General → Resume Project* e aggiungi `NEXT_PUBLIC_DISCORD_INVITE_URL=https://discord.gg/TUO_INVITO`.
4. **GitHub Release:** su `https://github.com/gabryimp/krovex/releases` crea la release `v0.1.0` e carica `apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe`.
5. **Bot Discord:** compila `apps/bot/.env` (partendo da `apps/bot/.env.example`), avvia il bot e lancia `/setup-server` + `/ticket-panel` nel server Discord.
6. **Keep-alive gratuito:** crea un monitor su **UptimeRobot** verso `https://krovex-api.onrender.com/health` ogni 10–14 minuti.
7. **Firma commerciale (per rimuovere SmartScreen):** configura **Azure Trusted Signing** o un certificato **EV** seguendo `docs/CODE_SIGNING.md`.
