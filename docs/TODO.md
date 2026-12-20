# Krovex — To-Do List (Solo Cose Rimaste)

> Tutto ciò che è già completato è documentato in [STATO_PROGETTO.md](STATO_PROGETTO.md).  
> Qui restano **solo le attività aperte** prima del lancio (tra ~1 mese) e gli upgrade opzionali v1.1.

---

## 1. Test Beta in Locale (Questo Mese)
- [ ] Testare sul tuo PC (con `pnpm.cmd --filter @krovex/desktop dev:bypass`) e su 2–3 PC di amici (Win 10 + Win 11, Intel + AMD, NVIDIA + AMD):
  - [ ] Applicazione/rollback dei 100 tweak (incluso `Visual Effects: Adjust for Best Performance`) e **Ripristina tutto**.
  - [ ] **Tweaks → Debloat & Servizi** (14 app + 10 servizi reversibili).
  - [ ] **Dashboard → Benchmark prima e dopo** + snapshot reali.
  - [ ] **Cleaner → Startup Manager** e **Processi Attivi**.
  - [ ] **Guide & Check** (Diagnostica WHEA/SSD/Ethernet, scorciatoie Windows, Guida BIOS + XMP + Punto di Ripristino).
  - [ ] **System Tray Popover**, **Overlay HUD** (`Ctrl+Shift+O`) e **Smart Boost** (`Ctrl+Shift+B`).
  - [ ] **FiveM PC-Check Guard** reale.
  - [ ] Scansione finale `Krovex-Setup-0.1.0.exe` su **VirusTotal**.

---

## 2. Lancio & Sicurezza (Tra ~1 Mese — Prima di Vendere)
- [ ] **Riaccendere hosting:** riattivare **Render** (`krovex-api`) e **Vercel** (`krovex`) e verificare `/status`.
- [ ] **Sicurezza Render:** ruotare i segreti (`SERVER_PEPPER`, `ADMIN_API_SECRET`, `ADMIN_PASSWORD`, `ADMIN_TOTP_SECRET`, `BOT_SERVICE_TOKEN`, `JWT_PRIVATE_KEY_PEM`) e impostare `ADMIN_REQUIRE_TOTP=true`.
- [ ] **Link Discord:** inserire `NEXT_PUBLIC_DISCORD_INVITE_URL` su Vercel.
- [ ] **Bot Discord 24/7:** compilare `apps/bot/.env`, avviare il bot su host always-on e lanciare `/setup-server` + `/ticket-panel` nel server Discord.
- [ ] **GitHub Release (`v0.1.0`):** caricare `apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe` nelle Releases di GitHub.
- [ ] **Keep-alive API:** configurare **UptimeRobot** (gratis) su `https://krovex-api.onrender.com/health` ogni 10–14 min.
- [ ] **Revisione `/legal`:** inserire i dati reali del titolare in Termini, Privacy GDPR e Rimborsi.
- [ ] **Firma Digitale Commerciale (per rimuovere Windows SmartScreen):** attivare **Azure Trusted Signing** (~€10/mese) o certificato **EV** (vedi `docs/CODE_SIGNING.md`) + invio a **Microsoft Security Intelligence**.

---

## 3. Upgrade Opzionali (v1.1 / Futuro)
- [ ] **Sidebar a 3 gruppi** (Principale / Ottimizzazione / Guide & Sistema) con mini stato Boost/HUD in basso.
- [ ] **Dominio custom** (es. `krovex.gg`) collegato a Vercel + aggiornamento `CORS_ORIGINS` su Render.
- [ ] **Email OTP reali:** aggiungere `RESEND_API_KEY` + dominio verificato (se vuoi passare da `AUTO_VERIFY_EMAIL=true` a OTP).
- [ ] **Cookie `HttpOnly` su `/admin`** al posto di `localStorage`.
- [ ] **Benchmark FPS reale via `PresentMon`** (in affiancamento a quello simulato).
- [ ] **Supporto ventole GPU AMD (`amdadlx64.dll`)** in `Krovex.Helper` (oggi live solo su NVIDIA `nvapi64.dll`).
- [ ] **QR Code integrato in `Settings`** per aprire direttamente il Controllo Remoto da telefono.
- [ ] *(Opzionale)* Riattivare **Krovex Route** con 1–2 VPS WireGuard (`infra/wireguard/provision-node.yml`).
