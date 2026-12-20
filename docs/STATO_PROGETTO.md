# Stato del Progetto Krovex — Riepilogo Completo

> **Ultimo aggiornamento:** 20 Dicembre 2026  
> **Stato:** `IN STANDBY` (Tool Desktop v0.1.0 completo e verificato; fase sito + lancio tra 1–2 mesi)  
> **Repository GitHub:** `https://github.com/gabryimp/krovex` (branch `main`)  
> **Cartella Desktop:** `C:\Users\rosag\Desktop\krovex`  
> **Copia Scratch:** `C:\Users\rosag\.gemini\antigravity\scratch\krovex`

---

## 1. Tutto ciò che è stato completato

### App Desktop (`apps/desktop`) & Helper `.NET 8` (`apps/helper`)
- **105 Tweak Windows reversibili** in `packages/shared/src/catalog/tweaks.catalog.json` (backup cifrato Windows DPAPI, `0` servizi di sistema/anti-cheat toccati):
  - Performance, Rete, Privacy e Preferenze Windows (inclusi OneDrive removal, Mouse Acceleration, Sticky Keys, Estensioni file, Num Lock, `Visual Effects: Adjust for Best Performance`, fix anti-microstutter `MMCSS SystemResponsiveness=10`).
  - Toggle ON/OFF ottimistico + rollback selettivo per categoria + **Ripristina tutto**.
- **Tweaks → Debloat, Servizi, App Store & Personalizzazione Gaming** (`DebloatPanel.tsx` + `debloatService.ts`):
  - **14 app Windows preinstallate** + **10 servizi Windows** con rilevamento reale, rimozione/disabilitazione reversibile e 1-click **Applica tutto consigliato**.
  - **15 App & Driver essenziali (Winget)** installabili 1-click.
  - **Krovex Start Menu:** installazione/disinstallazione MSI 100% silenziose (download diretto GitHub Release, zero `winget`), sprite pulsante Start `[K]` dark-glass `56×168` anti-sovrapposizione e skin dark ufficiale compilata `Midnight` *(nota tecnica: mai usare file `.skin7` plain-text senza bitmap compilate)*.
  - **Taskbar Gaming Windows 11:** `Predefinita` / `Trasparente` / `Vetro Krovex` / `Opaca Dark`, `Icone Centrate` / `Sinistra`, `Barra Pulita`, `Auto-Hide` e `Ripristina Barra`.
- **Dashboard, Telemetria 1:1 & Benchmark:**
  - Reader persistente `pdh.dll` (`PdhAddEnglishCounterW` in `telemetry.ts`) sincronizzato con **Gestione Attività Windows 11** (`% Processor Utility`, GHz Turbo live, processi ogni 1.5s, GPU ogni 3s).
  - Snapshot reali Prima/Dopo + card **Benchmark prima e dopo** (`FpsBenchmarkCard.tsx`).
- **Hardware Tuning Reale (`apps/helper`):**
  - Power Limit NVIDIA reale (`nvidia-smi -pl`), **curva ventole NVIDIA live & RPM** via `nvapi64.dll`, **PCIe MSI Mode** e **Interrupt Affinity** (`6/6` test unitari `.NET 8` verdi).
  - *(Core/Memory Offset e Voltage Curve restano solo profilo; `amdadlx64.dll` AMD pianificato per v1.1.)*
- **Sezione Cleaner & Avvio Automatico Sincronizzato:**
  - Pulizia cache & temp, pulizia RAM Standby, rimozione Ghost Devices.
  - **Startup Manager sincronizzato bidirezionalmente con Windows Task Manager** (`StartupApproved` 12-byte `REG_BINARY` + UWP/Store `AppModel\SystemAppData` + auto-refresh al focus).
  - **Processi Attivi** ordinati per RAM occupata con ricerca nome/PID e blocklist processi critici.
- **Sezione Guide & Check (`GuidePage.tsx` + `BiosPage.tsx`):**
  - **Tab 1 — Manutenzione & Diagnostica:** errori WHEA 7 giorni, salute/temp SSD & NVMe, link Ethernet, checklist salvata in locale, **10 Pannelli Classici Windows**, **7 scorciatoie 1-click** e **Riavvia Spooler Stampa**.
  - **Tab 2 — Guida BIOS / UEFI:** rilevamento sola lettura (scheda madre, CPU, RAM + avviso XMP/EXPO, UEFI/Secure Boot/TPM/VT-x), percorsi ASUS/MSI/Gigabyte/ASRock e **Riavvia nel BIOS (UEFI) 1-click**.
- **Sicurezza, Stabilità, Troubleshoot & UX:**
  - **Centro Sicurezza, Punto di Ripristino & Troubleshoot (1-Click)** in Impostazioni (`SettingsPage.tsx`): crea Punto di Ripristino, `rstrui.exe`, Ripristina tutti i 105 tweak, `DISM + SFC`, Reset Rete, FiveM PC-Check Repair, Reset Taskbar/Start, Esporta Diagnostica `.txt`.
  - **React `AppErrorBoundary`** globale in `main.tsx`.
  - **Hardening PowerShell `-EncodedCommand` UTF-16LE** su tutti gli script multi-riga (`debloatService.ts`, `telemetry.ts`, `biosService.ts`, `diagnosticsService.ts`), verificato live senza errori.
  - **Chiusura permanente 1-click:** TitleBar pulsante rosso *Esci*, System Tray Popover *Chiudi del tutto*, JumpList Taskbar (`--quit`).
  - **Modalità locali:** `dev:bypass` (senza login) e **`dev:showcase` / `--showcase`** (Dry-Run sicuro per demo e video).
  - **Parità IPC verificata:** `97` invoke = `97` handle (`diff = 0`), catalogo `105 = 105 = 105` (`shared` / `helper` / `web`), `0` sourcemap.
  - **Krovex Route** in pausa (rimossa dalla Sidebar, codice conservato).

### Sito Web (`apps/web`), API (`apps/api`), Bot Discord (`apps/bot`) & Video Promo
- **Sito Web Next.js 14:** Landing + simulatore 1:1 (6 lingue), **Mega Guida `/docs` (150 schede reali)**, `/status`, `/download`, `/account` (con controllo remoto da telefono), `/admin` (2FA TOTP, zero dati demo), SEO (`sitemap.xml`, `robots.txt`).
- **Backend API Fastify + Prisma (Neon PostgreSQL):** Native ESM, persistenza completa, lockout anti-bruteforce, `AUTO_VERIFY_EMAIL=true` (Hard Gate licenza attivo), GitHub Actions CI.
- **Bot Discord.js:** `/setup-server`, `/ticket-panel` (trascrizione `.txt`), `/genkey`, `/revoke`, `/sales`, `/announce`, `/clear`, `/buy`, `/redeem`, `/status`, `/resethwid`, `/faq`, `/docs`, `/vouch`.
- **Video Promo completati:**
  - Master 1080p 60fps sul Desktop: `C:\Users\rosag\Desktop\Krovex_Promo_Final_2026.mp4` (`50.62 MB`, ~70.7s, VO neurale italiano + beat + SFX).
  - Versione invideo Cinema Grade 16:9: `https://invideo.io/@gabry-461015/krovex-launch-showcase-video/tree/main/seq-2.1`.

---

## 2. Dove siamo rimasti esattamente (Standby)

- **Codice & Git:** tutto committato e pushato su `origin/main` (albero di lavoro pulito).
- **Installer Windows finale:** `apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe`, firmato localmente come `CN=Krovex Di Gabriele Impalà`.
- **SHA-256 attuale:** `E6B3EA1AE91D6F5F39552A8A41781156F43C77D26B87196A450560236C1F2613`
- **Hosting attualmente SPENTO / IN PAUSA:**
  - **Vercel (`krovex`):** in pausa (`live: false`).
  - **Render (`krovex-api`):** sospeso / offline.
- **Backup completi:**
  - Cartella sul Desktop: `C:\Users\rosag\Desktop\krovex` (esclusi `node_modules`/`.next` → al primo utilizzo lancia `pnpm.cmd install`).
  - ZIP Desktop: `C:\Users\rosag\Desktop\krovex-backup-2026-12-20.zip`
  - ZIP Scratch: `C:\Users\rosag\.gemini\antigravity\scratch\krovex-backup-2026-12-20.zip`

---

## 3. Cosa resta da fare alla ripresa / lancio (tra 1–2 mesi)

1. **Rifinire il sito Web (`apps/web`)** se desideri nuove sezioni o aggiornamenti grafici pre-lancio.
2. **Riaccendere hosting:** riattivare **Render** (`krovex-api`) e **Vercel** (`krovex`).
3. **Sicurezza pre-vendita:** ruotare i segreti su Render (`SERVER_PEPPER`, `ADMIN_API_SECRET`, `ADMIN_PASSWORD`, `ADMIN_TOTP_SECRET`, `BOT_SERVICE_TOKEN`, `JWT_PRIVATE_KEY_PEM`) e attivare `ADMIN_REQUIRE_TOTP=true`.
4. **Link Discord sul sito:** aggiungere `NEXT_PUBLIC_DISCORD_INVITE_URL` su Vercel.
5. **Avviare il Bot Discord:** compilare `apps/bot/.env`, avviare il bot (host 24/7) e lanciare `/setup-server` nel server Discord.
6. **GitHub Release:** caricare `Krovex-Setup-0.1.0.exe` nelle Releases di GitHub (`v0.1.0`).
7. **Keep-alive API:** configurare **UptimeRobot** (gratis) su `https://krovex-api.onrender.com/health` ogni 10–14 min.
8. **Rimuovere SmartScreen (commerciale):** firmare con **Azure Trusted Signing** (~€10/mese) o certificato **EV** e inviare la release a **Microsoft Security Intelligence**.
9. *(Opzionale v1.1)*: Sidebar a 3 gruppi, FPS reali via `PresentMon`, ventole AMD `amdadlx64.dll`.
