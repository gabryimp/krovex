# Krovex

> **Less latency. More control.**

Suite professionale per l'ottimizzazione PC gaming su Windows: motore tweak reversibile cifrato DPAPI, tuning hardware nativo `.NET 8`, portale web con Mega Guida `/docs` (145 schede), API licensing Fastify + Prisma e Bot Discord completo.

---

## Documentazione Principale

| Guida | A chi è rivolta | Contenuto |
| :--- | :--- | :--- |
| **[Prompt Ripresa Chat & Tutorial](docs/PROMPT_RIPRESA_CHAT.md)** | Riprendere in nuova chat | Prompt pronto da copiare/incollare per continuare senza perdere contesto + tutorial passo passo |
| **[Stato Progetto & Dove Siamo Rimasti](docs/STATO_PROGETTO.md)** | Riepilogo completo | Tutto ciò che è stato fatto, stato attuale hosting/installer e checklist esatta per il lancio |
| **[Guida Owner & Ripristino](docs/GUIDA_OWNER.md)** | Sviluppatore / Proprietario | Come ripartire da zero se cambi PC, variabili env (Render/Vercel/Bot), accensione/spegnimento hosting, gestione vendite/licenze, sicurezza pre-lancio |
| **[Guida Cliente](docs/GUIDA_CLIENTE.md)** | Utenti finali / Clienti | Installazione, verifica SHA-256, riscatto chiave, uso di Tweaks/Boost/HUD/BIOS/Diagnostica, controllo remoto da telefono, ripristino e supporto |
| **[Guida Deploy](docs/DEPLOY_LAUNCH.md)** | Infrastruttura | Configurazione hosting gratuito (Neon + Render + Vercel) |
| **[Code Signing](docs/CODE_SIGNING.md)** | Release Windows | Firma digitale installer per rimuovere Windows SmartScreen |

---

## Struttura del Monorepo

```text
krovex/
├── apps/
│   ├── desktop/        # Electron + React + Tailwind + Framer Motion (100 tweak, HUD, Tray Popover, Guide & Check + BIOS)
│   ├── helper/         # C# .NET 8 Windows Helper (Registry/DPAPI, nvapi64.dll ventole NVIDIA, nvidia-smi, MSI/IRQ)
│   ├── helper.tests/   # Test unitari xUnit per Krovex.Helper
│   ├── api/            # Fastify + Prisma + PostgreSQL (Licensing, Auth, Remote Cloud, Admin, Discord)
│   ├── web/            # Next.js 14 (Landing, Simulatore, /docs 145 schede, /account, /admin, /status, /download)
│   └── bot/            # Discord.js Bot (/setup-server, /ticket-panel, /genkey, /revoke, /vouch, /docs, trascrizioni)
├── packages/
│   └── shared/         # Tipi TypeScript condivisi, schemi Zod e catalogo 100 tweak
├── docs/               # Guide Owner, Cliente, Deploy e Code Signing
├── scripts/            # Script di firma locale
├── render.yaml         # Blueprint Docker gratuito per Render.com
└── .github/workflows/  # CI automatica (build/typecheck monorepo + test .NET 8)
```

---

## Ripartire da Zero (Disaster Recovery)

Se cambi PC o perdi la cartella locale, tutto il codice è salvato su GitHub (`main`). Ti bastano **Node.js 20+**, **pnpm 9.15+**, **Git** e **.NET 8 SDK**:

```powershell
# 1. Clona il progetto
git clone https://github.com/gabryimp/krovex.git
cd krovex

# 2. Installa le dipendenze
pnpm.cmd install

# 3. Compila il pacchetto condiviso
pnpm.cmd --filter @krovex/shared build

# 4. Compila e copia il .NET 8 Helper dentro l'app Desktop
dotnet publish apps/helper/Krovex.Helper.csproj -c Release -r win-x64 --self-contained false -o apps/desktop/resources/helper

# 5. Rigenera l'installer Windows (.exe)
pnpm.cmd --filter @krovex/desktop package:win
```

L'installer finale viene creato in:
`apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe`

---

## Comandi Rapidi di Sviluppo

```powershell
# Avvia Desktop in modalità developer (SENZA login — disattivato nelle build .exe)
pnpm.cmd --filter @krovex/desktop dev:bypass

# Avvia il sito Web in locale (http://localhost:3000 — incluse /docs e /status)
pnpm.cmd --filter @krovex/web dev

# Avvia il Bot Discord (richiede apps/bot/.env compilato)
pnpm.cmd --filter @krovex/bot start

# Verifiche complete (typecheck + build)
pnpm.cmd --filter @krovex/shared build
pnpm.cmd --filter @krovex/api build
pnpm.cmd --filter @krovex/bot build
pnpm.cmd --filter @krovex/web build
pnpm.cmd --filter @krovex/desktop typecheck
dotnet test apps/helper.tests/Krovex.Helper.Tests.csproj
```

---

## Infrastruttura & Hosting

- **Database:** Neon PostgreSQL (EU Frankfurt)
- **API Backend:** Render.com Docker (`https://krovex-api.onrender.com`)
- **Sito Web:** Vercel Hobby (`https://krovex-tau.vercel.app`, Root Directory: `apps/web`)
- **Download Installer:** GitHub Releases (`Krovex-Setup-0.1.0.exe`)
- **Ultimo SHA-256 verificato:** `5127A089FE8E360B91243701E83768104841DA5F15DB07D066B2D7A8A089E162`

---

## Prompt Rapido per Riprendere il Progetto in una Nuova Chat

Se hai eliminato la vecchia chat, incolla questo prompt all'inizio di una nuova conversazione (guida completa passo passo in [docs/PROMPT_RIPRESA_CHAT.md](docs/PROMPT_RIPRESA_CHAT.md)):

```text
Ciao! Continuiamo il progetto Krovex in C:\Users\rosag\.gemini\antigravity\scratch\krovex (repo https://github.com/gabryimp/krovex, branch main).
Leggi prima README.md, docs/STATO_PROGETTO.md e docs/GUIDA_OWNER.md per il contesto completo.
Vercel (krovex) e Render (krovex-api) sono attualmente spenti/in pausa per il mese di test locali; per testare Desktop senza login usiamo pnpm.cmd --filter @krovex/desktop dev:bypass. Rispondi in italiano in modo conciso.
Oggi voglio fare questo: [SCRIVI QUI COSA VUOI FARE]
```
