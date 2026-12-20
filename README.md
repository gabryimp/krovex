# Krovex

> **Less latency. More control.**  
> **Stato attuale:** `IN STANDBY` — App Desktop `v0.1.0` completata, verificata e messa in sicurezza; lancio pubblico (Sito + API + Bot Discord) previsto tra 1–2 mesi.

Suite professionale all-in-one per l'ottimizzazione PC gaming su Windows: **App Desktop Electron + Helper nativo `.NET 8`**, **Portale Web Next.js 14** con Mega Guida `/docs`, **Backend API Fastify + Prisma** e **Bot Discord completo**.

---

## Documentazione Rapida

| Guida | A chi è rivolta | Contenuto |
| :--- | :--- | :--- |
| **[Prompt Ripresa Chat & Tutorial](docs/PROMPT_RIPRESA_CHAT.md)** | Sviluppo | Prompt pronto da copiare/incollare per riprendere in una nuova chat + tutorial passo passo |
| **[Stato Progetto](docs/STATO_PROGETTO.md)** | Riepilogo | Tutto ciò che è stato fatto, stato attuale standby/hosting/installer e punto esatto in cui siamo rimasti |
| **[To-Do List](docs/TODO.md)** | Prossimi step | Solo le attività rimaste aperte (lancio tra 1–2 mesi, upgrade opzionali v1.1) |
| **[Guida Owner & Operazioni](docs/GUIDA_OWNER.md)** | Proprietario | Rebuild `.exe`, variabili d'ambiente (Render/Vercel/Bot), accensione/spegnimento hosting, sicurezza |
| **[Guida Cliente](docs/GUIDA_CLIENTE.md)** | Clienti | Installazione, verifica SHA-256, riscatto chiave, uso quotidiano, controllo remoto e ripristino |
| **[Code Signing](docs/CODE_SIGNING.md)** | Release Windows | Firma digitale commerciale (Azure Trusted Signing / EV) per rimuovere SmartScreen |

---

## Tutte le Caratteristiche

### 1. App Desktop (`apps/desktop`) & Helper `.NET 8` (`apps/helper`)
- **105 Tweak Windows Reversibili (DPAPI):**
  - Performance, Rete, Privacy e Preferenze Windows (inclusi OneDrive removal, Mouse Acceleration, Sticky Keys, Estensioni file, Num Lock, Visual Effects: Adjust for Best Performance), ognuno con backup cifrato Windows DPAPI prima della scrittura e `0` servizi di sistema/anti-cheat toccati.
  - Preset pronti **Multi-Game + GPU**, **AI Auto-Config**, toggle ON/OFF istantaneo, rollback selettivo per categoria e **Ripristina tutto**.
- **Tweaks → Debloat, Servizi, App Store & Personalizzazione Gaming:**
  - **14 app Windows preinstallate** + **10 servizi Windows** con rilevamento reale, rimozione/disabilitazione reversibile e pulsante 1-click **Applica tutto consigliato**.
  - **15 App & Driver essenziali (Winget)** installabili 1-click (Brave, Discord, Steam, OBS, 7-Zip, VLC, MSI Afterburner, HWiNFO, GPU-Z, ecc.).
  - **Krovex Start Menu:** installazione e disinstallazione MSI 100% silenziose (download diretto GitHub Release, zero dipendenza da `winget`), icona pulsante Start `[K]` dark-glass `56×168` anti-sovrapposizione e skin dark ufficiale `Midnight`.
  - **Taskbar Gaming Windows 11:** stili `Predefinita` / `Trasparente` / `Vetro Krovex` / `Opaca Dark`, `Icone Centrate` / `Sinistra`, `Barra Pulita`, `Auto-Hide` e `Ripristina Barra` istantaneo.
- **Dashboard, Telemetria 1:1 & Benchmark:**
  - Telemetria live sincronizzata con **Gestione Attività Windows 11** tramite reader persistente `pdh.dll` (`% Processor Utility`, GHz Turbo live, processi ogni 1.5s, GPU ogni 3s), 4 temi e 6 lingue (`IT`, `EN`, `ES`, `FR`, `DE`, `PT`).
  - **Snapshot reali Prima/Dopo** (Ping, CPU, RAM, Processi + export PNG) + card **Benchmark prima e dopo** (FPS medi, 1% low, FT Score).
- **Hardware Tuning (`Krovex.Helper` `.NET 8`):**
  - Power Limit NVIDIA reale (`nvidia-smi -pl`), **curva ventole NVIDIA live & RPM** via `nvapi64.dll`, **PCIe MSI Mode** e **Interrupt Affinity** (P-Core / E-Core).
  - *(Core/Memory Offset e Voltage Curve restano solo profilo per evitare crash driver; `amdadlx64.dll` AMD è pianificato per v1.1.)*
- **Smart Boost, HUD, System Tray & Chiusura Permanente:**
  - **Smart Boost** (`Ctrl + Shift + B`) con 4 preset (`Competitive`, `Balanced`, `Streaming`, `Laptop`) e **Games Hero Launcher**.
  - **Mini Overlay HUD animata click-through** (`Ctrl + Shift + O`, zero DLL injection, anti-cheat safe).
  - **System Tray Popover dark-glass animato** + chiusura permanente 1-click da **TitleBar** (pulsante rosso *Esci*), **Tray Popover** (*Chiudi del tutto*) e **JumpList Taskbar** (`--quit`).
  - **FiveM PC-Check Guard** integrato (verifica + riparazione 1-click).
- **Cleaner, Auto-Start Sincronizzato & Processi Attivi:**
  - Pulizia file temporanei, cache browser/Discord/Steam/Epic/GPU/FiveM, pulizia **RAM Standby** e **Ghost Devices**.
  - **Startup Manager sincronizzato bidirezionalmente con Windows Task Manager:** legge e scrive le chiavi ufficiali `StartupApproved` (`REG_BINARY` 12 byte) + app UWP/Store (`AppModel\SystemAppData`) con auto-refresh al focus.
  - **Processi Attivi:** ordinati per RAM MB con ricerca nome/PID e terminazione protetta da blocklist di sistema.
- **Guide & Check (2 Tab integrate):**
  - **Manutenzione & Diagnostica:** Diagnostica reale (**WHEA 7 giorni**, **salute/temp SSD & NVMe**, **link Ethernet**), checklist salvata in locale, **10 Pannelli Classici Windows**, **7 scorciatoie 1-click** e **Riavvia Spooler Stampa**.
  - **Guida BIOS / UEFI:** rilevamento sola lettura (scheda madre, CPU, RAM + avviso XMP/EXPO, UEFI/Secure Boot/TPM/VT-x), percorsi **ASUS / MSI / Gigabyte / ASRock** e **Riavvia nel BIOS (UEFI) 1-click**.
- **Sicurezza, Stabilità, Troubleshoot & Modalità Showcase:**
  - **Centro Sicurezza, Punto di Ripristino & Troubleshoot (1-Click)** in Impostazioni: crea Punto di Ripristino, apri `rstrui.exe`, Ripristina tutti i 105 tweak, `DISM + SFC`, Reset Rete, FiveM PC-Check Repair, Reset Taskbar/Start, Esporta Diagnostica `.txt`.
  - **React `AppErrorBoundary`** globale, script PowerShell multi-riga protetti in `-EncodedCommand` UTF-16LE, **Hard Gate licenza** (DPAPI + heartbeat always-online), `CloudRemoteWorker` (timeout 20s) e crash logger `<userData>/crash.log`.
  - Modalità locali developer: `dev:bypass` (senza login) e **`dev:showcase` / `--showcase`** (Dry-Run sicuro per demo e video senza modificare il sistema).

---

### 2. Sito Web (`apps/web` — Next.js 14)
- **Landing & Simulatore Interattivo 1:1** (6 lingue, curva ventole trascinabile).
- **Mega Guida & Docs (`/docs` — 150 Schede Reali):** 8 capitoli con ricerca globale, indice, paginazione, **Stampa / Salva PDF** e **Catalogo completo dei 105 Tweak** filtrabile.
- **Area Clienti (`/account`), Download (`/download`), Stato (`/status`) & Admin (`/admin`):** riscatto chiavi, controllo remoto da telefono, checksum SHA-256, gestione licenze/ordini/2FA TOTP (senza dati demo), SEO (`sitemap.xml`, `robots.txt`).

---

### 3. Bot Discord (`apps/bot`) & Backend API (`apps/api`)
- **Bot Discord.js:** `/setup-server`, `/ticket-panel` (con trascrizione `.txt` automatica), `/genkey`, `/revoke`, `/sales`, `/announce`, `/clear`, `/buy`, `/redeem`, `/status`, `/resethwid`, `/faq`, `/docs`, `/vouch`.
- **API Fastify + Prisma + PostgreSQL Neon:** Native ESM, `scrypt`, `HMAC-SHA256`, JWT Ed25519, rate limiting, CORS allowlist, `AUTO_VERIFY_EMAIL=true` (Hard Gate sempre attivo), **GitHub Actions CI** (`.github/workflows/ci.yml`).

---

## Struttura del Monorepo

```text
krovex/
├── apps/
│   ├── desktop/        # Electron + React + Tailwind + Framer Motion
│   ├── helper/         # C# .NET 8 Windows Helper (Registry/DPAPI, nvapi64.dll, MSI/IRQ)
│   ├── helper.tests/   # Test unitari xUnit (6/6 passing)
│   ├── api/            # Fastify + Prisma + PostgreSQL
│   ├── web/            # Next.js 14 (Landing, /docs, /account, /admin, /status, /download)
│   └── bot/            # Discord.js Bot
├── packages/
│   └── shared/         # Tipi TypeScript condivisi, schemi Zod e catalogo 105 tweak
├── docs/               # Guide Owner, Cliente, Stato, TODO, Prompt Ripresa, Code Signing
├── scripts/            # Script di firma locale (sign-local.ps1)
├── render.yaml         # Blueprint Docker per Render.com
└── .github/workflows/  # CI automatica
```

---

## Ripartire da Zero (o dalla Cartella Desktop)

Servono **Node.js 20+**, **pnpm 9.15+**, **Git** e **.NET 8 SDK**.  
*(Nota: la copia sul Desktop `C:\Users\rosag\Desktop\krovex` esclude `node_modules` e `.next` per restare leggera; al primo avvio lancia `pnpm.cmd install` una sola volta.)*

```powershell
git clone https://github.com/gabryimp/krovex.git
cd krovex
pnpm.cmd install
pnpm.cmd --filter @krovex/shared build
dotnet publish apps/helper/Krovex.Helper.csproj -c Release -r win-x64 --self-contained false -o apps/desktop/resources/helper
pnpm.cmd --filter @krovex/desktop package:win
```

### Comandi Rapidi di Sviluppo

```powershell
# Avvia Desktop in modalità developer (SENZA login — disattivato nelle build .exe)
pnpm.cmd --filter @krovex/desktop dev:bypass

# Avvia Desktop in modalità Showcase / Dry-Run (demo & video: simula modifiche senza scrivere sul PC)
pnpm.cmd --filter @krovex/desktop dev:showcase

# Avvia il sito Web in locale (http://localhost:3000 — incluse /docs e /status)
pnpm.cmd --filter @krovex/web dev

# Firma localmente Helper + Installer (self-signed dev)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\sign-local.ps1 -SignAll
```

---

## Infrastruttura, Backup & Release Attuale

- **Stato Hosting:** **Vercel (`krovex`) IN PAUSA** · **Render (`krovex-api`) SPENTO** (fino al lancio tra 1–2 mesi)
- **Database:** Neon PostgreSQL (EU Frankfurt)
- **Cartella Desktop:** `C:\Users\rosag\Desktop\krovex`
- **Backup ZIP Desktop:** `C:\Users\rosag\Desktop\krovex-backup-2026-12-20.zip`
- **Installer firmato localmente (`CN=Krovex Di Gabriele Impalà`):** `apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe`
- **SHA-256 Installer:** `E6B3EA1AE91D6F5F39552A8A41781156F43C77D26B87196A450560236C1F2613`
- **Video Promo pronti:**
  - Master 1080p 60fps sul Desktop: `C:\Users\rosag\Desktop\Krovex_Promo_Final_2026.mp4`
  - Versione Cinema Grade su invideo: `https://invideo.io/@gabry-461015/krovex-launch-showcase-video/tree/main/seq-2.1`

---

## Prompt Rapido per Riprendere il Progetto in una Nuova Chat

Se hai eliminato la vecchia chat, incolla questo prompt all'inizio di una nuova conversazione (guida completa passo passo in [docs/PROMPT_RIPRESA_CHAT.md](docs/PROMPT_RIPRESA_CHAT.md)):

```text
Ciao! Riprendiamo il progetto Krovex (attualmente in standby) nella cartella C:\Users\rosag\Desktop\krovex (repo https://github.com/gabryimp/krovex, branch main).
Leggi prima README.md, docs/STATO_PROGETTO.md, docs/TODO.md e docs/GUIDA_OWNER.md per il contesto completo.
Vercel (krovex) e Render (krovex-api) sono in pausa fino al lancio; per testare Desktop usiamo pnpm.cmd --filter @krovex/desktop dev:bypass (oppure dev:showcase per dry-run sicuro). Rispondi in italiano in modo conciso.
Oggi voglio fare questo: [SCRIVI QUI COSA VUOI FARE]
```
