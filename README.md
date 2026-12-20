# Krovex

> **Less latency. More control.**

Suite professionale all-in-one per l'ottimizzazione PC gaming su Windows: **App Desktop Electron + Helper nativo `.NET 8`**, **Portale Web Next.js 14** con Mega Guida `/docs`, **Backend API Fastify + Prisma** e **Bot Discord completo**.

---

## Documentazione Rapida

| Guida | A chi è rivolta | Contenuto |
| :--- | :--- | :--- |
| **[Prompt Ripresa Chat & Tutorial](docs/PROMPT_RIPRESA_CHAT.md)** | Sviluppo | Prompt pronto da copiare/incollare per riprendere in una nuova chat + tutorial passo passo |
| **[Stato Progetto](docs/STATO_PROGETTO.md)** | Riepilogo | Tutto ciò che è stato fatto, stato attuale hosting/installer e punto esatto in cui siamo rimasti |
| **[To-Do List](docs/TODO.md)** | Prossimi step | Solo le attività rimaste aperte (test beta, lancio tra 1 mese, upgrade opzionali v1.1) |
| **[Guida Owner & Operazioni](docs/GUIDA_OWNER.md)** | Proprietario | Rebuild `.exe`, variabili d'ambiente (Render/Vercel/Bot), accensione/spegnimento hosting, sicurezza |
| **[Guida Cliente](docs/GUIDA_CLIENTE.md)** | Clienti | Installazione, verifica SHA-256, riscatto chiave, uso quotidiano, controllo remoto e ripristino |
| **[Code Signing](docs/CODE_SIGNING.md)** | Release Windows | Firma digitale commerciale (Azure Trusted Signing / EV) per rimuovere SmartScreen |

---

## Tutte le Caratteristiche

### 1. App Desktop (`apps/desktop`) & Helper `.NET 8` (`apps/helper`)
- **100 Tweak Windows Reversibili (DPAPI):**
  - Performance (61), Rete (17) e Privacy (22), ognuno con backup cifrato Windows DPAPI prima della scrittura.
  - Preset pronti **Multi-Game + GPU**, **AI Auto-Config** (analizza hardware, giochi e rete), **Visual Effects: Adjust for Best Performance** (8 chiavi reali Windows), toggle ON/OFF istantaneo, rollback selettivo per categoria e **Ripristina tutto**.
- **Tweaks → Debloat & Servizi:**
  - **14 app Windows preinstallate** (Clipchamp, Teams personale, Skype, Xbox Game Bar, Mappe, Meteo, Notizie, Feedback Hub, OneNote, Cortana, Paint 3D, Mixed Reality Portal, Microsoft 365 Copilot, Solitario) con rilevamento reale e rimozione singola o 1-click.
  - **10 servizi Windows** (Fax, Geolocalizzazione, Touch Keyboard, Remote Registry, Servizi Xbox, Windows Insider, Retail Demo, Downloaded Maps Manager, Smart Card, Bluetooth) con stato reale, disabilitazione 1-click e ripristino reversibile su *Manuale*, più pulsante **Applica tutto consigliato (App + Servizi)**.
- **Dashboard & Benchmark:**
  - Telemetria live ottimizzata (CPU, GPU, RAM, Ping, Disco, Processi) con 4 temi selezionabili e 6 lingue (`IT`, `EN`, `ES`, `FR`, `DE`, `PT`).
  - **Snapshot reali Prima/Dopo** (Ping, CPU, RAM, Processi + export PNG) + card **Benchmark prima e dopo** (FPS medi, 1% low, FT Score con barre grigio/verde).
- **Hardware Tuning (`Krovex.Helper` `.NET 8`):**
  - Power Limit NVIDIA reale (`nvidia-smi -pl`).
  - **Curva ventole GPU NVIDIA live & lettura RPM** via `nvapi64.dll` con isteresi e ripristino automatico alla chiusura.
  - Gestione **Modalità PCIe MSI** e **Interrupt Affinity** (P-Core / E-Core).
  - *(Nota trasparente: Core/Memory Offset e Voltage Curve sono salvati solo come profilo per evitare crash driver; `amdadlx64.dll` AMD è pianificato per v1.1.)*
- **Smart Boost, HUD & System Tray:**
  - **Smart Boost** (`Ctrl + Shift + B`) con 4 preset (`Competitive`, `Balanced`, `Streaming`, `Laptop`) e **Games Hero Launcher**.
  - **Mini Overlay HUD animata click-through** (`Ctrl + Shift + O`, zero DLL injection, anti-cheat safe).
  - **System Tray Popover dark-glass animato** (click destro/sinistro, telemetria live, Boost, azioni rapide, Quick Jump).
  - **FiveM PC-Check Guard** integrato (verifica + riparazione 1-click).
- **Cleaner, Auto-Start & Processi Attivi:**
  - Pulizia sicura file temporanei, cache browser/Discord/Steam/Epic/GPU/FiveM, pulizia **RAM Standby** e rimozione **Ghost Devices**, più riparazione file Windows (`DISM / SFC`).
  - **Startup Manager (Avvio Automatico):** HKCU, HKLM, WOW6432Node e StartupFolder reversibile (`.krovex_disabled`) con filtri `All / Active / Disabled`.
  - **Processi Attivi:** lista on-demand ordinata per RAM MB, ricerca per nome/PID e chiusura sicura con blocklist processi critici di Windows.
- **Guide & Check (2 Tab integrate):**
  - **Manutenzione & Diagnostica:** Diagnostica reale (**errori WHEA 7 giorni**, **salute/temp SSD & NVMe**, **link Ethernet 100 Mbps vs 1 Gbps**), checklist Driver/Bluetooth/Stampanti/Monitor/Audio, **7 scorciatoie 1-click Windows** e **Riavvia Spooler Stampa**.
  - **Guida BIOS / UEFI:** rilevamento sola lettura (scheda madre, CPU, RAM + avviso XMP/EXPO spento, UEFI/Secure Boot/TPM/VT-x), percorsi menu **ASUS / MSI / Gigabyte / ASRock**, **Punto di Ripristino Windows 1-click** e **Riavvia nel BIOS (UEFI) 1-click**.
- **Sicurezza & Controllo Remoto:**
  - **Hard Gate licenza** con token cifrati DPAPI, heartbeat always-online, `CloudRemoteWorker` (timeout 20s), crash logger locale `<userData>/crash.log` e script locale `dev:bypass` (attivo solo in sviluppo, mai nelle build `.exe`).

---

### 2. Sito Web (`apps/web` — Next.js 14)
- **Landing & Simulatore Interattivo 1:1:** animazioni fluide, sfondo canvas dinamico, simulatore completo dell'app Desktop (inclusa curva ventole trascinabile e 6 lingue live).
- **Mega Guida & Docs (`/docs` — 145 Schede Reali):**
  - 8 capitoli con ricerca globale, indice laterale, paginazione e **Stampa / Salva PDF**: Inizio & Sicurezza, Guida BIOS/UEFI con checklist salvabile anche da telefono, GPU/Ventole/MSI, Rete & DNS, Tutorial FiveM/Valorant/CS2/Fortnite/Anti-Stutter, **Catalogo completo dei 100 Tweak** filtrabile, Troubleshooting/FAQ e Glossario.
- **Area Clienti (`/account`):** login/registrazione, riscatto chiave licenza, download verificato, gestione dispositivi/HWID, **Controllo Remoto PC da telefono**, ticket supporto e accesso rapido a `/docs`.
- **Download & Stato Servizi (`/download`, `/status`):** checksum **SHA-256** copiabile, link VirusTotal, ping live `/health` con latenza ms.
- **Pannello Admin (`/admin`):** login protetto (username/password + supporto 2FA TOTP), gestione chiavi/licenze/ordini (senza dati demo), coupon, HWID blacklist, banner in-app, statistiche live e assistenza remota opt-in.
- **SEO & Sicurezza:** `sitemap.xml`, `robots.txt`, header CSP / `X-Frame-Options` / `X-Robots-Tag: noindex` su `/admin` e `/account`.

---

### 3. Bot Discord (`apps/bot` — Discord.js)
- **Setup & Assistenza Automatica:**
  - `/setup-server` — crea automaticamente ruoli, categorie, canali e pannelli Krovex.
  - `/ticket-panel` & `/ticket` — categorie (Acquisto, Supporto Tecnico, FiveM PC-Check, HWID/Account), pulsanti *Prendi in carico* e *Chiudi Ticket* con **trascrizione automatica `.txt`** inviata nel canale log staff.
- **Vendita, Licenze & Community:**
  - Staff: `/genkey` (`MONTHLY`/`QUARTERLY`/`YEARLY`/`LIFETIME`), `/revoke`, `/sales`, `/announce`, `/clear`.
  - Utenti: `/buy`, `/redeem` (assegna ruolo Cliente), `/status`, `/resethwid`, `/faq`, `/docs` (card Mega Guida) e `/vouch` (recensioni 1–5 stelle pubblicate in `#feedback`).

---

### 4. Backend API (`apps/api` — Fastify + Prisma + PostgreSQL Neon)
- Native ESM (`NodeNext`), persistenza completa su PostgreSQL Neon (utenti, sessioni, licenze, dispositivi/HWID, ordini, coupon, ticket, blacklist, link Discord).
- Sicurezza: `scrypt` password hashing, chiavi `HMAC-SHA256`, JWT Ed25519, lockout anti-bruteforce, rate limiting, CORS allowlist, `AUTO_VERIFY_EMAIL=true` per vendite Discord (con Hard Gate licenza sempre attivo).
- **GitHub Actions CI (`.github/workflows/ci.yml`):** verifica automatica di `shared`, `api`, `bot`, `web`, `desktop` e test `.NET 8` ad ogni push.

---

## Struttura del Monorepo

```text
krovex/
├── apps/
│   ├── desktop/        # Electron + React + Tailwind + Framer Motion
│   ├── helper/         # C# .NET 8 Windows Helper (Registry/DPAPI, nvapi64.dll, MSI/IRQ)
│   ├── helper.tests/   # Test unitari xUnit per Krovex.Helper
│   ├── api/            # Fastify + Prisma + PostgreSQL
│   ├── web/            # Next.js 14 (Landing, /docs, /account, /admin, /status, /download)
│   └── bot/            # Discord.js Bot
├── packages/
│   └── shared/         # Tipi TypeScript condivisi, schemi Zod e catalogo 100 tweak
├── docs/               # Guide Owner, Cliente, Stato, TODO, Prompt Ripresa, Code Signing
├── scripts/            # Script di firma locale (sign-local.ps1)
├── render.yaml         # Blueprint Docker gratuito per Render.com
└── .github/workflows/  # CI automatica
```

---

## Ripartire da Zero (Disaster Recovery)

Se cambi PC o perdi la cartella locale, ti bastano **Node.js 20+**, **pnpm 9.15+**, **Git** e **.NET 8 SDK**:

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

# Avvia il sito Web in locale (http://localhost:3000 — incluse /docs e /status)
pnpm.cmd --filter @krovex/web dev

# Firma localmente Helper + Installer (self-signed dev)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\sign-local.ps1 -SignAll
```

---

## Infrastruttura & Release Attuale

- **Database:** Neon PostgreSQL (EU Frankfurt)
- **API Backend:** Render.com Docker (`https://krovex-api.onrender.com`)
- **Sito Web:** Vercel Hobby (`https://krovex-tau.vercel.app`, Root Directory: `apps/web`)
- **Installer:** `apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe` (firmato localmente `CN=Krovex Di Gabriele Impalà`)
- **Ultimo SHA-256 verificato:** `387A8B26B8E7695D87F682FE84068FCFD3A4C0752B60FBC544B0B1823CF9DE31`

---

## Prompt Rapido per Riprendere il Progetto in una Nuova Chat

Se hai eliminato la vecchia chat, incolla questo prompt all'inizio di una nuova conversazione (guida completa passo passo in [docs/PROMPT_RIPRESA_CHAT.md](docs/PROMPT_RIPRESA_CHAT.md)):

```text
Ciao! Continuiamo il progetto Krovex in C:\Users\rosag\.gemini\antigravity\scratch\krovex (repo https://github.com/gabryimp/krovex, branch main).
Leggi prima README.md, docs/STATO_PROGETTO.md, docs/TODO.md e docs/GUIDA_OWNER.md per il contesto completo.
Vercel (krovex) e Render (krovex-api) sono attualmente spenti/in pausa per il mese di test locali; per testare Desktop senza login usiamo pnpm.cmd --filter @krovex/desktop dev:bypass. Rispondi in italiano in modo conciso.
Oggi voglio fare questo: [SCRIVI QUI COSA VUOI FARE]
```
