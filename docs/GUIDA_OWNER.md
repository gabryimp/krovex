# Guida Owner & Operazioni — Krovex

Questa guida raccoglie tutto ciò che ti serve come **proprietario/sviluppatore** per gestire, testare, aggiornare, mettere online/offline e vendere Krovex — anche se dovessi cambiare PC o perdere la cronologia delle chat.

---

## 1. Modalità Developer (Test in Locale Senza Login)

Per testare tutte le funzioni dell'app Desktop senza dover accedere all'API:

```powershell
cd C:\Users\rosag\.gemini\antigravity\scratch\krovex
pnpm.cmd --filter @krovex/desktop dev:bypass
```

- Usa `KROVEX_DEV_BYPASS_AUTH=1`, che funziona **solo quando l'app NON è pacchettizzata** (`!app.isPackaged`).
- Nell'installer finale `Krovex-Setup-0.1.0.exe` distribuito ai clienti il bypass **non funziona mai** (Hard Gate licenza sempre attivo).

Per provare il sito web in locale (incluse `/docs` e `/status`):

```powershell
pnpm.cmd --filter @krovex/web dev
```

Apri `http://localhost:3000`, `http://localhost:3000/docs`, `http://localhost:3000/status`.

---

## 2. Come Aggiornare l'Installer `.exe` e lo SHA-256

Ogni volta che modifichi l'app Desktop o l'Helper `.NET 8`:

```powershell
# (Solo se hai modificato apps/helper)
dotnet test apps/helper.tests/Krovex.Helper.Tests.csproj
dotnet publish apps/helper/Krovex.Helper.csproj -c Release -r win-x64 --self-contained false -o apps/desktop/resources/helper

# Compila shared + installer Windows
pnpm.cmd --filter @krovex/shared build
pnpm.cmd --filter @krovex/desktop typecheck
pnpm.cmd --filter @krovex/desktop package:win

# Calcola il nuovo SHA-256
(Get-FileHash apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe -Algorithm SHA256).Hash
```

Dopo aver ottenuto il nuovo hash:
1. Aggiorna `INSTALLER_SHA256` in `apps/web/src/app/download/page.tsx` e `apps/web/src/app/status/page.tsx`.
2. Fai `git commit` e `git push origin main`.
3. Carica il nuovo `Krovex-Setup-0.1.0.exe` nella **GitHub Release** (`v0.1.0` o nuova versione).

---

## 3. Hosting: Accendere e Spegnere Sito e API

### Sito Web (Vercel — progetto `krovex`)
- **URL:** `https://krovex-tau.vercel.app`
- **Root Directory:** `apps/web`
- **Pausa / Riattivazione:** Dashboard Vercel → progetto `krovex` → **Settings → General → Pause / Resume Project**.
- **Variabili d'ambiente su Vercel:**
  - `NEXT_PUBLIC_API_URL` = `https://krovex-api.onrender.com`
  - `NEXT_PUBLIC_DISCORD_INVITE_URL` = `https://discord.gg/TUO_INVITO` *(da inserire prima del lancio)*

### API Backend (Render.com — servizio `krovex-api`)
- **URL:** `https://krovex-api.onrender.com`
- **Sospensione / Riattivazione:** Dashboard Render → `krovex-api` → **Settings → Suspend / Resume Web Service**.
- **Nota piano Free:** va in sleep dopo 15 minuti di inattività (risveglio in 20–50s). Per tenerlo sempre sveglio al lancio, imposta un monitor gratuito su **UptimeRobot** che fa GET su `https://krovex-api.onrender.com/health` ogni 10–14 minuti.
- **Variabili d'ambiente su Render** *(non scrivere mai i valori reali nel codice!)*:
  - `DATABASE_URL` — stringa PostgreSQL Neon (`?sslmode=require`)
  - `CORS_ORIGINS` — `https://krovex-tau.vercel.app` (aggiungi il tuo dominio custom quando lo colleghi)
  - `TRUST_PROXY` — `true`
  - `AUTO_VERIFY_EMAIL` — `true` (per vendita manuale via Discord senza OTP; metti `false` quando aggiungi `RESEND_API_KEY`)
  - `ADMIN_USERNAME` — il tuo username admin
  - `ADMIN_PASSWORD` — password forte per login `/admin`
  - `ADMIN_API_SECRET` — segreto lungo random
  - `ADMIN_TOTP_SECRET` — segreto Base32 per 2FA (Google Authenticator / Authy)
  - `ADMIN_REQUIRE_TOTP` — imposta `true` prima di aprire le vendite pubbliche
  - `SERVER_PEPPER` — stringa random lunga per hashing
  - `JWT_PRIVATE_KEY_PEM` / `JWT_PUBLIC_KEY_PEM` — coppia chiavi Ed25519/RSA per i token
  - `BOT_SERVICE_TOKEN` — token condiviso tra API e Bot Discord
  - `RESEND_API_KEY` — *(opzionale, solo se attivi email OTP reali)*

---

## 4. Bot Discord (`apps/bot`)

1. Copia `apps/bot/.env.example` in `apps/bot/.env` e inserisci:
   - `DISCORD_BOT_TOKEN`
   - `DISCORD_CLIENT_ID`
   - `DISCORD_GUILD_ID`
   - `KROVEX_API_URL=https://krovex-api.onrender.com`
   - `KROVEX_WEB_URL=https://krovex-tau.vercel.app`
   - `BOT_SERVICE_TOKEN` *(uguale a quello su Render)*
   - `ADMIN_API_SECRET` *(uguale a quello su Render)*
2. Avvia il bot:
   ```powershell
   pnpm.cmd --filter @krovex/bot build
   pnpm.cmd --filter @krovex/bot start
   ```
3. Nel tuo server Discord lancia:
   - `/setup-server` — crea automaticamente ruoli, categorie, canali e pannelli.
   - `/ticket-panel` — pubblica il pannello ticket interattivo.

### Comandi Staff & Vendita
- `/genkey plan:<MONTHLY|QUARTERLY|YEARLY|LIFETIME> quantity:<1-20>` — genera chiavi licenza da inviare al cliente dopo il pagamento.
- `/revoke license_id:<id>` — revoca una licenza.
- `/sales` — statistiche live vendite e licenze.
- `/announce` — annuncio ufficiale formattato.
- `/clear amount:<1-100>` — pulizia rapida chat.
- Chiusura ticket: salva automaticamente la trascrizione `.txt` nel canale `#log-ticket` / `#staff-log`.

---

## 5. Checklist Sicurezza Prima di Aprire le Vendite

- [ ] Ruota tutti i segreti (`SERVER_PEPPER`, `ADMIN_API_SECRET`, `ADMIN_PASSWORD`, `ADMIN_TOTP_SECRET`, `BOT_SERVICE_TOKEN`, `JWT_PRIVATE_KEY_PEM`) se sono stati condivisi in chat di test.
- [ ] Imposta `ADMIN_REQUIRE_TOTP=true` su Render e configura il codice 2FA sul tuo telefono.
- [ ] Imposta `NEXT_PUBLIC_DISCORD_INVITE_URL` su Vercel.
- [ ] Carica l'ultimo `Krovex-Setup-0.1.0.exe` nelle GitHub Releases (`v0.1.0`).
- [ ] Riattiva Render e Vercel, verifica `https://krovex-tau.vercel.app/status` (API Online + SHA-256 corretto).
- [ ] *(Consigliato)* Attiva **Azure Trusted Signing** (vedi `docs/CODE_SIGNING.md`) per rimuovere l'avviso Windows SmartScreen.
