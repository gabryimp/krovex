# Krovex — Guida Hosting 100% GRATIS (€0/mese) & Lancio

Puoi mettere online tutto **Krovex** senza spendere nulla usando questi 4 servizi gratuiti:

| Componente | Servizio Gratis | Costo |
|---|---|---|
| **Database PostgreSQL** | [Neon.tech](https://neon.tech) (Free Tier 0.5 GB) | **€0/mese** |
| **Backend API (`apps/api`)** | [Render.com](https://render.com) (Free Web Service + Docker) | **€0/mese** |
| **Sito Web (`apps/web`)** | [Vercel.com](https://vercel.com) (Hobby Tier) | **€0/mese** |
| **Installer `.exe` (93 MB)** | **GitHub Releases** (banda illimitata) | **€0/mese** |

---

## Step 1 — Carica il progetto su GitHub (Repository Privato)
1. Crea un nuovo repository **privato** su [github.com/new](https://github.com/new) chiamato `krovex`.
2. Dal terminale in `C:\Users\rosag\.gemini\antigravity\scratch\krovex`:
```powershell
git remote add origin https://github.com/TUO_USERNAME/krovex.git
git branch -M main
git push -u origin main
```

---

## Step 2 — Crea il Database PostgreSQL gratis su Neon
1. Registrati su [neon.tech](https://neon.tech) (anche con GitHub) → **New Project** → nome `krovex`, regione **Europe (Frankfurt)**.
2. Copia la stringa **Connection String (`DATABASE_URL`)** (inizia con `postgresql://...`).
   *(Le tabelle Prisma vengono create automaticamente all'avvio del server su Render!)*

---

## Step 3 — Deploy Backend API gratis su Render
1. Registrati su [render.com](https://render.com) con GitHub.
2. Clicca **New +** → **Blueprint** (oppure **Web Service** → seleziona il repo `krovex`, Render riconosce automaticamente `render.yaml` e `apps/api/Dockerfile`).
3. Inserisci le variabili d'ambiente:
   - `DATABASE_URL` = la stringa copiata da Neon
   - `SERVER_PEPPER` = chiave casuale 64 char (generata sotto)
   - `ADMIN_API_SECRET` = la tua password admin
   - `ADMIN_TOTP_SECRET` = chiave Base32 per Google Authenticator / Authy
   - `BOT_SERVICE_TOKEN` = token casuale per il bot Discord
   - `PADDLE_WEBHOOK_SECRET` = `placeholder-paddle` (poi metti quello vero di Paddle)
   - `JWT_PRIVATE_KEY_PEM` e `JWT_PUBLIC_KEY_PEM` = coppia Ed25519 (con `\n` al posto degli a capo)
   - `WEB_URL` e `CORS_ORIGINS` = l'URL del sito Vercel (es. `https://krovex.vercel.app`) — lo aggiorni appena finito lo Step 4!
4. Clicca **Deploy**. Alla fine avrai il tuo backend HTTPS, es. `https://krovex-api.onrender.com` (verifica aprendo `https://krovex-api.onrender.com/health`).

> **Tip**: Su Render Free il server va in sleep dopo 15 min di inattività (si risveglia in ~20s alla prima richiesta). Per tenerlo sempre sveglio gratis, aggiungi un ping ogni 10 min su `https://krovex-api.onrender.com/health` usando [UptimeRobot](https://uptimerobot.com) (gratis)!

---

## Step 4 — Deploy Sito Web + Admin Panel gratis su Vercel
1. Registrati su [vercel.com](https://vercel.com) con GitHub → **Add New Project** → importa il repo `krovex`.
2. Imposta:
   - **Root Directory**: `apps/web`
   - **Framework Preset**: `Next.js`
   - **Environment Variable**:
     - `NEXT_PUBLIC_API_URL` = `https://krovex-api.onrender.com` *(l'URL di Render dallo Step 3)*
3. Clicca **Deploy**!
4. Copia l'URL Vercel ottenuto (es. `https://krovex-xxx.vercel.app`) e incollalo su Render nelle env `WEB_URL` e `CORS_ORIGINS`.

---

## Step 5 — Carica l'Installer `.exe` gratis su GitHub Releases
1. Nel tuo repo GitHub → **Releases** → **Create a new release** (tag `v0.1.0`).
2. Trascina `apps\desktop\dist-installer\Krovex-Setup-0.1.0.exe` nei file allegati e pubblica.
3. Ora puoi già entrare su `https://tuo-sito.vercel.app/admin`, generare chiavi e far testare Krovex ai tuoi beta tester!

---

## Step 6 — Quando vorrai iniziare a vendere (Opzionale / Fase Commerciale)
- **Dominio personalizzato** (`krovex.gg`, ~€10–15/anno su Cloudflare/Porkbun) collegato gratis a Vercel + Render.
- **Pagamenti Paddle**: crea i 4 piani e imposta il webhook su `https://krovex-api.onrender.com/v1/webhooks/paddle`.
- **Firma Digitale Windows**: segui [CODE_SIGNING.md](CODE_SIGNING.md) (~$10/mese con Azure Trusted Signing) per eliminare l'avviso Windows SmartScreen.
