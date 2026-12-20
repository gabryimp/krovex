# Stato del Progetto Krovex — Riepilogo Completo

> **Ultimo aggiornamento:** 20 Dicembre 2026  
> **Repository GitHub:** `https://github.com/gabryimp/krovex` (branch `main`)  
> **Cartella locale:** `C:\Users\rosag\.gemini\antigravity\scratch\krovex`

---

## 1. Tutto ciò che è stato completato

### App Desktop (`apps/desktop`) & Helper `.NET 8` (`apps/helper`)
- **100 Tweak Windows reversibili** in `packages/shared/src/catalog/tweaks.catalog.json` (backup cifrato Windows DPAPI):
  - Fix anti-microstutter applicati (`MMCSS SystemResponsiveness=10`, rimosso duplicato `Win32PrioritySeparation`, ridotti i tweak aggressivi non raccomandati).
  - Aggiunto tweak **Visual Effects: Adjust for Best Performance** (`perf.reduce_visual_effects`, 8 chiavi reali Windows, marcato `recommended: true`).
  - Toggle ON/OFF fluido con aggiornamento ottimistico + rollback selettivo per categoria (`performance` / `network` / `privacy`) + **Ripristina tutto**.
- **Sezione Tweaks → Debloat & Servizi** (`DebloatPanel.tsx` + `debloatService.ts`):
  - **14 app Windows preinstallate** con rilevamento reale, rimozione singola e pulsante 1-click *Rimuovi app*.
  - **10 servizi Windows** con stato reale, *Disabilita / Ripristina (Manuale)* e pulsante 1-click **Applica tutto consigliato (App + Servizi)**.
- **Dashboard → Benchmark prima e dopo** (`FpsBenchmarkCard.tsx`):
  - KPI **FPS medi**, **1% low** e **FT Score** con barre di confronto animate (**grigio: baseline**, **verde: dopo i tweak**) legate al numero reale di tweak attivi, affiancato agli snapshot reali di telemetria (Ping, CPU, RAM, Processi).
- **Hardware Tuning Reale (`apps/helper`)**:
  - Power Limit NVIDIA reale (`nvidia-smi -pl`).
  - **Curva ventole NVIDIA live & lettura RPM** tramite `nvapi64.dll` (`NvApiInterop.cs` + `HardwareTuningService.cs`), con ripristino automatico alla chiusura.
  - Modalità **PCIe MSI** e **Interrupt Affinity**.
  - *(Nota trasparente: Core/Memory Offset e Voltage Curve restano solo profilo per evitare crash driver; `amdadlx64.dll` AMD non è collegato.)*
- **Sezione Cleaner**:
  - Pulizia sicura cache & temp, pulizia RAM Standby, rimozione Ghost Devices.
  - **Startup Manager / Avvio Automatico** (HKCU, HKLM, WOW6432Node, StartupFolder reversibile `.krovex_disabled`) con filtri `All / Active / Disabled` e badge `ON/OFF`.
  - **Processi Attivi** ordinati per RAM occupata con ricerca per nome/PID e pulsante **Termina** protetto da blocklist processi di sistema.
- **Sezione Guide & Check** (`GuidePage.tsx` + `BiosPage.tsx` + `diagnosticsService.ts`):
  - **Tab 1 — Manutenzione & Diagnostica:** Diagnostica reale (**errori WHEA ultimi 7 giorni**, **salute/temp SSD & NVMe**, **link Ethernet 100 Mbps vs 1 Gbps**), checklist Driver/Bluetooth/Stampanti/Monitor/Audio salvata in locale, **7 scorciatoie 1-click Windows** e **Riavvia Spooler Stampa**.
  - **Tab 2 — Guida BIOS / UEFI:** rilevamento sola lettura (scheda madre, CPU, RAM + avviso XMP/EXPO spento, UEFI/Secure Boot/TPM/VT-x), percorsi ASUS/MSI/Gigabyte/ASRock, **Punto di Ripristino Windows 1-click** e **Riavvia nel BIOS (UEFI) 1-click**.
- **UI, Performance & Stabilità**:
  - **System Tray Popover dark-glass animato** (`trayPopover.ts`, click destro/sinistro, telemetria live CPU/RAM/Ping, Boost, preset, azioni rapide).
  - **Mini Overlay HUD animata** (`Ctrl+Shift+O`) e **Smart Boost** (`Ctrl+Shift+B`).
  - Polling telemetria e Game Watcher ridotti dell'~80% per eliminare lag.
  - **Krovex Route** messa in pausa (rimossa dalla Sidebar, codice conservato).
  - Timeout `cloudRemoteWorker.ts` alzato a `20s` + crash logger globale `<userData>/crash.log`.
  - Script locale developer **`pnpm.cmd --filter @krovex/desktop dev:bypass`** (salta il login solo in locale non pacchettizzato; nell'`.exe` dei clienti la protezione resta 100% attiva).

### Sito Web (`apps/web` — Next.js 14)
- Landing page con animazioni, simulatore interattivo 1:1 (6 lingue), pricing collegato alla vendita su Discord.
- **Mega Guida `/docs` (145 schede reali):** tutti i 100 tweak Windows con filtri, guida BIOS con checklist salvabile da telefono, tuning, rete, tutorial FiveM/Valorant/CS2/Fortnite/anti-stutter, FAQ, glossario e pulsante **Stampa / PDF**.
- **Stato Servizi `/status`** con ping live `/health`, latenza ms e SHA-256 release.
- **SEO:** `sitemap.xml` e `robots.txt` (`/admin` e `/account` esclusi dall'indicizzazione).
- **Area Clienti (`/account`):** riscatto chiave licenza, download, controllo remoto da telefono, gestione dispositivi/HWID, ticket supporto, card Mega Guida.
- **Area Admin (`/admin`):** login con username/password (+ supporto 2FA TOTP), gestione chiavi/licenze/ordini, tutti i dati demo rimossi.

### Backend API (`apps/api`) & Bot Discord (`apps/bot`)
- **API Fastify + Prisma (PostgreSQL Neon):** Native ESM, persistenza DB completa (utenti, licenze, dispositivi, ordini, ticket, link Discord), lockout anti-bruteforce, rate-limit, `AUTO_VERIFY_EMAIL=true` per vendita Discord (Hard Gate licenza sempre attivo).
- **Bot Discord (`apps/bot`):** `/setup-server`, `/ticket-panel`, `/genkey`, `/revoke`, `/sales`, `/announce`, `/clear`, `/buy`, `/redeem`, `/status`, `/resethwid`, `/faq`, `/docs`, `/vouch` e **trascrizione automatica `.txt`** alla chiusura dei ticket.
- **GitHub Actions CI:** `.github/workflows/ci.yml` verifica build/typecheck di tutto il monorepo + test `.NET 8`.

---

## 2. Dove siamo rimasti esattamente

- **Codice & Git:** tutto committato e pushato su `origin/main` (cartella pulita).
- **Installer Windows finale:** `apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe` (`98,070,104` byte), firmato localmente come `CN=Krovex Di Gabriele Impalà` (self-signed per test).
- **SHA-256 attuale:** `3E7B8D60B5372639819987309AF877B6911E111B8B3158119CF3779098B3A1CC`
- **Hosting attualmente SPENTO / IN PAUSA (come richiesto per il mese di test):**
  - **Vercel (`krovex`):** in pausa (`live: false`).
  - **Render (`krovex-api`):** sospeso / offline (`503`).
- **Backup locale ZIP:** salvato in `C:\Users\rosag\.gemini\antigravity\scratch\krovex-backup-2026-12-20.zip`.

---

## 3. Cosa resta da fare al lancio (tra 1 mese)

1. **Riaccendere hosting:** riattivare **Render** (`krovex-api`) e **Vercel** (`krovex`).
2. **Sicurezza pre-vendita:** ruotare i segreti su Render (`SERVER_PEPPER`, `ADMIN_API_SECRET`, `ADMIN_PASSWORD`, `ADMIN_TOTP_SECRET`, `BOT_SERVICE_TOKEN`, `JWT_PRIVATE_KEY_PEM`) e attivare `ADMIN_REQUIRE_TOTP=true`.
3. **Link Discord sul sito:** aggiungere `NEXT_PUBLIC_DISCORD_INVITE_URL` su Vercel.
4. **Avviare il Bot Discord:** compilare `apps/bot/.env`, avviare il bot (host 24/7) e lanciare `/setup-server` nel server Discord.
5. **GitHub Release:** caricare `Krovex-Setup-0.1.0.exe` nelle Releases di GitHub (`v0.1.0`).
6. **Keep-alive API:** configurare **UptimeRobot** (gratis) su `https://krovex-api.onrender.com/health` ogni 10–14 min.
7. **Rimuovere SmartScreen (opzionale/commerciale):** firmare con **Azure Trusted Signing** (~€10/mese) o certificato **EV** e inviare la release a **Microsoft Security Intelligence**.
8. *(Opzionale v1.1)*: applicare la Sidebar a 3 gruppi, aggiungere lettura FPS reale via `PresentMon` e ventole AMD `amdadlx64.dll`.
