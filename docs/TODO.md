# Krovex — To-Do List & Roadmap

> **Obiettivo**: 1–2 mesi di beta/test su PC reali, poi lancio commerciale v1.0.

---

## Fase 1 — App Desktop (Durante i Test Beta)

### 1. Krovex AI Auto-Config Engine (Smart Optimizer) — COMPLETATO
- [x] **Analisi automatica Hardware + Giochi + Rete** (`telemetry.ts`, `autoConfig.ts`): rileva CPU, GPU vendor (NVIDIA/AMD/Intel), RAM, Windows Build, Desktop vs Laptop (batteria) ed Ethernet vs Wi-Fi + giochi installati.
- [x] **Motore di raccomandazione spiegato**: genera il profilo ottimale spiegando *perché* ogni tweak è incluso o escluso, rispettando sempre FiveM PC-Check Guard, Vanguard/HVCI e Windows Defender + suggerimento miglior DNS da benchmark reale e preset Boost.
- [x] **UI dedicata ("AI Auto-Config")** in Sidebar e pulsante rapido in Dashboard (`AutoConfigPage.tsx`) con traduzione completa in 6 lingue (`autoconfig.ts`), Review Modal e backup DPAPI.

### 2. Rifiniture Hardware Tuning (Opzionale)
- [ ] Collegamento diretto alle DLL ufficiali `nvapi64.dll` (NVIDIA) / `amdadlx64.dll` (AMD) in `Krovex.Helper` per applicare anche offset Core/Memory Clock e curva ventole a livello driver (oggi su NVIDIA il Power Limit e il Reset funzionano già live via `nvidia-smi`).

---

## Fase 2 — Cloud Remote Control, Admin Panel & Sito (Pre-Lancio)

### 3. Krovex Cloud Remote Control (Area Utente `/account` + Assistenza `/admin`) — COMPLETATO
- [x] **API Cloud Remote & Telemetria** (`apps/api/src/app.ts`): `/v1/remote/heartbeat`, `/v1/remote/device/:id`, `/v1/remote/command`, `/v1/remote/poll/:id` con whitelist rigida di sole azioni Krovex (zero porte aperte, zero RAT).
- [x] **Gestione dal telefono / Area Utente (`/account`)**: stato live PC (`Online`/`Offline`), CPU/GPU/Ping/FiveM Guard + controlli rapidi (Boost ON/OFF, FiveM Repair, Cooling Boost, Cleaner, Restore Defaults).
- [x] **Modalità Assistenza Remota Opt-In (15 min — zero AnyDesk)**: codice temporaneo 6 cifre (`482-917`) in `/account` con **Revoca Accesso** + pannello staff in `/admin` (`/v1/admin/support/connect` & `/command`) e Audit Trail completo.

### 4. Admin Panel SaaS Upgrades (`/admin`) — COMPLETATO
- [x] **Login a sessione 8h** (`POST /v1/admin/login` + `/logout` + `x-admin-session` + modalità Preview Demo locale).
- [x] **Grafici Vendite & Metriche (7 / 30 / 90 giorni)** + 6 KPI card live.
- [x] **Gestione Coupon, Creator & Reseller** (`/v1/admin/coupons` + `/v1/coupons/validate`, tracking utilizzi, tag sulle chiavi generate ed **Esporta CSV / TXT**).
- [x] **Scheda Cliente + Sospendi / Riattiva / Reset HWID / Revoca + HWID Blacklist** (`/v1/admin/hwid-blacklist`).
- [x] **Release Manager & Banner In-App live** (`/v1/admin/banner`, `/v1/public/banner`) con anteprima desktop in tempo reale.
- [x] **Stato Infrastruttura Live** (`/v1/admin/infra`): semaforo API, Repository/DB, WireGuard Route e Bot Discord + RAM/uptime.

### 5. Sito Pubblico (`/`, `/pricing`, `/download`) — COMPLETATO
- [x] **Simulatore Software Interattivo originale** nella Home (`KrovexSimulator.tsx`) con spotlight cursore, telemetria live, Boost, FiveM Guard simulabile, 92 tweak, curva ventole SVG, IRQ Core Affinity, DNS Benchmark e Ghost Cleaner.
- [x] **Pagina Download trasparente (`/download`)**: link diretto installer + **SHA-256 reale copiabile** (`15CF69C9...`) + link **VirusTotal** + changelog live da API.
- [x] **Coupon dinamici in `/pricing`** collegati a `/v1/coupons/validate` (gestiti da `/admin`).

### 6. Statistiche Live Sito & Utilizzo Tool (in `/admin` — Anonime & GDPR-Safe) — COMPLETATO
- [x] **Utenti Online in Tempo Reale**: contatore live visitatori sito (`webOnlineNow`) e PC attivi su **Krovex Desktop** (`desktopOnlineNow`) via heartbeat anonimo (`POST /v1/analytics/heartbeat`).
- [x] **Impostazioni, Tweak & Preset più cliccati**: classifica live dei tweak più applicati, preset giochi/GPU più scelti, pagine/tab più usate e distribuzione lingue (`GET /v1/admin/analytics`).
- [x] **Funnel Sito & Stream Live**: click su Download, interazioni Simulatore e flusso eventi anonimi in tempo reale nella nuova tab **Live Usage & Online** di `/admin`.

### 7. Polish Avanzato Sito, Simulatore 1:1 & Admin Completo — COMPLETATO
- [x] **Effetti visivi & Animazioni sul Sito Web (`apps/web`)**:
  - Animazioni fluide allo scroll (`Reveal`), spotlight reattivo al cursore (`SpotlightCard`), contatori animati (`AnimatedNumber`), griglia/particelle canvas (`DynamicBackdrop.tsx`) e shimmer sui CTA.
- [x] **Simulatore Software 1:1 completo direttamente sul Sito (`KrovexSimulator.tsx`)**:
  - Dashboard live completa, **AI Auto-Config** interattivo con scansione radar, **Tweaks**, Presets Giochi/GPU + **FiveM PC-Check Guard**, **Hardware Tuning** con punti della Curva Ventole SVG realmente trascinabili col mouse + MSI Interrupt Affinity, **Games Hero Launcher**, Cleaner + Ghost Devices, Log live e cambio lingua (`IT/EN/ES/FR/DE/PT`) in tempo reale dentro il simulatore.
- [x] **Sezione Admin completa (`/admin`)**:
  - Storico completo **Ordini & Pagamenti** (`GET /v1/admin/orders`, filtri stato, ricerca ed export CSV), gestione Ticket Supporto clienti, Coupon/Partner, Release/Banner in-app, HWID Blacklist, Assistenza Remota 15 min, Infrastruttura live e Registro Audit.

### 8. Ottimizzatore Desktop V2 (Login Reale, Effetti, Funzioni Avanzate & Ecosistema) — COMPLETATO
- [x] **Effetti Visivi, Animazioni & Temi**: Splash Screen animato all'avvio, 4 temi selezionabili (**Krovex Crimson**, **Obsidian Stealth**, **Emerald Pro**, **Amber Gold**), micro-animazioni Framer Motion e grafici telemetria live.
- [x] **Controllo PC & Ottimizzazioni Avanzate (100% Anti-Cheat Safe)**: **RAM Standby List Cleaner**, **Overlay HUD In-Game click-through** (`Ctrl+Shift+O`, zero DLL injection), **System Tray Quick Menu** + **Hotkey Globali** (`Ctrl+Shift+K`, `Ctrl+Shift+B`, `Ctrl+Shift+O`), Games Hero Launcher e Mouse Polling Rate Tester.
- [x] **Rete, Ping & Diagnosi Online**: **Live Game Server Ping Matrix**, **Bufferbloat & Connection Stability Grade (`A+`–`D`)** con consigli QoS, DNS Benchmark e **FiveM Deep Diagnostic Report** esportabile in 1 clic.
- [x] **Login Reale, Cloud & Auto-Updater**: Login Email/Password + Discord OAuth2 + Deep Link PKCE (`krovex://auth`), Hard Gate Always-Online, Banner Live In-App, Auto-Updater e **Cloud Remote Worker** attivo in Electron.

---

## Priorità Pre-Lancio (Checklist Obbligatoria Prima di Vendere)
- [x] **Sistema Auth Reale, Riscatto Chiavi & Hard Gate Always-Online — COMPLETATO**:
  - **Regole Core**: **Blocco totale (Hard Gate)** prima di accedere al tool (UI `AuthGate.tsx` + blocco IPC `assertAuthorized()` nel main process Electron); login **Email + Password + "Accedi con Discord" (OAuth2)**; **Always-Online** (heartbeat ogni 10 min + revoca istantanea da `/admin`).
  - **API & Prisma (`apps/api/src/routes/auth.ts`, `schema.prisma`)**: `scrypt` password hashing, chiavi `HMAC-SHA256` monouso non decrittabili (`POST /v1/licenses/redeem`), verifica email 6 cifre, cookie `HttpOnly`, Discord OAuth2, Deep Link PKCE `krovex://auth`, Ed25519 15 min + HWID binding & blacklist.
  - **Portale Account Reale (`apps/web/src/app/account/page.tsx`)**: Login, Registrazione, Verifica Email, Discord, Riscatto Chiave, accesso 1-click Desktop e Cloud Remote autenticato.
  - **Desktop Hard Gate & IPC Guard (`apps/desktop`)**: `AuthGate.tsx`, token cifrati Windows DPAPI, protocollo `krovex://`, heartbeat always-online e blocco IPC anti-bypass.
- [x] **Worker Cloud Remote + Auto-Updater dentro Electron — COMPLETATO** (`cloudRemoteWorker.ts`):
  - Polling/heartbeat live ogni 15s verso `/v1/remote/heartbeat` & `/v1/remote/poll/:licenseId` (comandi whitelisted da `/account` e codice assistenza 15 min `/admin`) + controllo aggiornamenti automatico (`updater:check`).
- [x] **Audit Completo Sicurezza, Bug & Stabilità Monorepo — COMPLETATO**:
  - **API & Shared**: autenticazione su `/v1/remote/*` e `/v1/license/reset-hwid`, fix HWID Blacklist lowercase + check su activate/validate, CORS allowlist, `timingSafeEqual`, fail-fast secret/JWT PEM in prod, CSRF `state` + email verificata su Discord OAuth2, lockout su `desktop-login`, fix `LICENSE_EXPIRED`, IP pool WireGuard, validazione webhook Paddle e schema `RoutingRegion`/`CustomDns`.
  - **Web & Bot**: fix login `/admin` (`adminSecret`/`totpCode`), endpoint `/v1/admin/licenses/search` con debounce, support connect `session.licenseId`, grafico revenue `h-full`, placeholder `{{pct}}`/`{{name}}` in `/pricing`, `metadataBase`, colori `*-muted` Tailwind, cookie `HttpOnly` e filtro licenze attive su `/account` e `/download`, fix timer `KrovexSimulator` e permessi/Docker/error-handling su `apps/bot`.
  - **Desktop**: eliminata race `validate`/`desktopHeartbeat` e perdita metadati vault, chiusi tutti i bypass Hard Gate (Tray, `Ctrl+Shift+B`, `GameWatcher`, 5 handler IPC), fix escape PowerShell `cleanRamStandby`, `AuthGate` fail-closed + pulsante Esci su revoca, CSP `connect-src`, Bearer JWT + `fan_balanced`/`fan_aggressive` su `CloudRemoteWorker`, shutdown pulito `helperClient`.
  - **Helper `.NET 8`**: fix deadlock stdout/stderr e crash timeout (`RunProcess`, `nvidia-smi`, `DISM/SFC`), lock thread-safe + rollback parziale multi-step in `TweakEngine`, scrittura atomica + salvataggio `.corrupt` backup, FiveM Guard su registro `ControlSet*` + `ProtectedServices`/`ProtectedProcesses`, rilevamento DHCP reale su DNS, validazione PCIe `instanceId` + cleanup MSI reset e comando IPC `shutdown` per GPU Watchdog.
- [x] **Persistenza PostgreSQL/Prisma completa su `apps/api` — COMPLETATO**:
  - Spostati `users`, `sessions`, `verificationCodes`, `desktopCodes`, `coupons`, `inAppBanner`, `tickets`, `hwidBlacklist`, `orders` e `discordLinks` dalle mappe in memoria alle tabelle Prisma (`schema.prisma` + `PrismaLicenseRepository` + `InMemoryLicenseRepository`).
- [x] **Build ESM nativa `@krovex/shared` per `node apps/api/dist/index.js` — COMPLETATO**:
  - Migrati `@krovex/shared` e `@krovex/api` a `NodeNext` con estensioni `.js` esplicite e `with { type: 'json' }` per i cataloghi JSON; verificato caricamento diretto con `node`.
- [ ] **Beta Test reali su 3–5 PC diversi (1–2 settimane)**:
  - Testare installer, uninstaller, 92 tweak, AI Auto-Config, Ghost Devices, RAM Standby e un **FiveM PC-Check reale** su Windows 10 e 11 (NVIDIA + AMD).

---

## Fase 3 — Lancio & Produzione (Ultime 2 Settimane Prima di Vendere)
- [ ] **Dominio + Hosting + Email**:
  - Dominio `krovex.gg`, VPS (~€5–10/mese) per `apps/api` + Postgres + Redis, Vercel (gratis) per `apps/web`, Resend/SMTP per email automatiche.
- [ ] **Paddle (Pagamenti + IVA EU automatica)**:
  - Approvazione account Paddle, creazione dei 4 prodotti (`Monthly / Quarterly / Yearly / Lifetime`) e collegamento Webhook -> invio automatico chiave via email.
- [ ] **Firma Digitale Windows (Azure Trusted Signing — ~$10/mese)**:
  - Fondamentale prima di vendere: senza firma digitale Windows SmartScreen blocca il `.exe` con la schermata blu "PC protetto da Windows" (`docs/CODE_SIGNING.md`).
- [ ] **Parte Legale & Community**:
  - Inserire i dati reali in `/legal` (Termini, Privacy GDPR, Rimborsi — Paddle lo controlla prima di approvare lo store) + aprire il server Discord ufficiale con `apps/bot` collegato.
- [ ] *(Opzionale)* Provisioning 1–2 VPS WireGuard (Milano / Francoforte) con `infra/wireguard/provision-node.yml` per attivare **Krovex Route**.
- [ ] Rigenerare installer finale firmato (`pnpm.cmd package:win`), calcolare SHA-256, scansionare su VirusTotal e caricarlo su CDN/GitHub Releases con `latest.yml`.

---

## Completati
- [x] **App Desktop + Helper `.NET 8`** (92 tweak reali reversibili con backup cifrato DPAPI + System Restore Point + audit log — inclusi Scheduler Quantum 0x24/0x26/0x28, SvcHost 16/32GB, MMCSS Audio, Timer Coalescing, DWM Low-Latency, Dual-CCD X3D, Intel P-Core, NVIDIA P-State, WPBT, IPv4, LLMNR, TDR Relax, Fast Keyboard, Long Paths, Classic Context Menu, Taskbar End Task, Privacy Policies).
- [x] **Ghost Devices Cleaner** (`cleanerService.ts`, `CleanerPage.tsx`): scansione e rimozione sicura dei vecchi dispositivi USB/audio/controller disconnessi da Gestione Dispositivi.
- [x] **Games Hero Launcher + Smart Game Boost** (`GamesPage.tsx`, `games:launch`): banner hero con copertina sfocata, tasto **Launch** (attiva Boost e avvia Steam/exe), griglia libreria poster e card `"+ Aggiungi gioco"`.
- [x] **Setup Wizard guidato a 3 step** (`OnboardingModal.tsx`): `Giochi -> Obiettivi -> Pronto` collegato direttamente ad **AI Auto-Config**.
- [x] **Schermata Account & Licenza split-screen** (`LicensePage.tsx`): crea account / accedi / accedi con il sito web + attivazione chiave licenza.
- [x] **Multi-Game + GPU Visual Presets** (6 Giochi + 3 GPU con copertine reali) + **FiveM Safe Mode automatico**.
- [x] **FiveM PC-Check Guard live** (verifica 11 servizi monitorati + Windows Defender, ripristino 1-click e hard blocklist in `TweakEngine.cs`).
- [x] **Hardware Tuning** (`TuningPage`): GPU Tuning & OC (NVML/ADLX/IGCL + Watchdog), Curva Ventole interattiva draggabile, Interrupt Policy / MSI Mode & griglia Affinità P-Core/E-Core con backup DPAPI, + tweak `NTFS Last Access`.
- [x] **Disk Cleaner potenziato**: Temp, Browser (+ Opera GX), Discord, Steam/Epic, Shader GPU (NVIDIA/AMD/Intel), FiveM Cache, Crash Dumps, WER, Delivery Optimization, Windows Update, Cestino (con Dry-Run) + DISM/SFC Repair + Startup Manager.
- [x] **Scanner giochi filtrato** (`gameScanner.ts`): rileva solo veri giochi (Steam, Epic, Riot, Battle.net, FiveM, Minecraft).
- [x] **6 Lingue sincronizzate** (`IT`, `EN`, `ES`, `FR`, `DE`, `PT`) con bandiere SVG nell'app desktop e selettore lingua nella Navbar/Home del sito web.
- [x] **Icona ufficiale Krovex** (`icon.ico` multi-size + `icon.png`) + **Installer & Uninstaller NSIS Windows** multilingua (`pnpm.cmd package:win`).
- [x] **Fix schermata vuota Desktop** sotto `prefers-reduced-motion` + `PageErrorBoundary`.
- [x] **Sito Web Dinamico & 6 Lingue sincronizzate al 100%** (`DynamicBackdrop.tsx`, `LanguageContext.tsx`, `KrovexSimulator.tsx`, `pricing`, `download`, `account`, `Footer.tsx`): sfondo animato HTML5 Canvas con particelle interattive e fasci luminosi, effetti shimmer/glow, Simulatore interattivo a 7 tab e traduzioni sincronizzate (`IT`, `EN`, `ES`, `FR`, `DE`, `PT`) su tutto il sito.
- [x] **Audit & Hardening completo Monorepo** (API, Web, Bot, Desktop, Helper `.NET 8`): risolti bug critici di sicurezza, auth, race condition, bypass Hard Gate, deadlock processi, backup atomici, FiveM Guard su registro e build/typecheck/test verdi al 100%.
