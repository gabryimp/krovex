# Krovex

> **Less latency. More control.**

Suite professionale per l'ottimizzazione PC gaming su Windows: motore tweak reversibile cifrato DPAPI, tuning hardware nativo `.NET 8`, portale web con Mega Guida `/docs` (145 schede), API licensing Fastify + Prisma e Bot Discord completo.

## Struttura del Monorepo

```text
krovex/
├── apps/
│   ├── desktop/        # Electron + React + Tailwind + Framer Motion (100 tweak, HUD, Tray Popover, Guide & BIOS)
│   ├── helper/         # C# .NET 8 Windows Helper (Registry/DPAPI, nvapi64.dll ventole NVIDIA, MSI/IRQ)
│   ├── helper.tests/   # Test unitari xUnit per Krovex.Helper
│   ├── api/            # Fastify + Prisma + PostgreSQL (Licensing, Auth, Remote Cloud, Admin)
│   ├── web/            # Next.js 14 (Landing, Simulatore, /docs 145 schede, /account, /admin, /status)
│   └── bot/            # Discord.js Bot (/setup-server, /ticket-panel, /genkey, /vouch, /docs, trascrizioni)
├── packages/
│   └── shared/         # Tipi TypeScript condivisi, schemi Zod e catalogo 100 tweak
├── docs/               # Documentazione deploy, code signing e audit
├── scripts/            # Script di firma locale
└── .github/workflows/  # CI automatica (build/typecheck monorepo + test .NET 8)
```

## Avvio Rapido (Sviluppo Locale)

```powershell
# Installa le dipendenze
pnpm.cmd install

# Compila il pacchetto condiviso
pnpm.cmd --filter @krovex/shared build

# Avvia l'app Desktop in modalità developer (senza login)
pnpm.cmd --filter @krovex/desktop dev:bypass

# Avvia il sito Web in locale (http://localhost:3000)
pnpm.cmd --filter @krovex/web dev
```

## Comandi Principali

- `pnpm.cmd --filter @krovex/desktop dev:bypass` — Avvia Electron + Vite in locale con bypass auth (disattivato automaticamente nelle build pacchettizzate)
- `pnpm.cmd --filter @krovex/desktop package:win` — Compila l'installer Windows `apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe`
- `pnpm.cmd --filter @krovex/web build` — Build produzione Next.js
- `pnpm.cmd --filter @krovex/bot build` — Compila il Bot Discord
- `pnpm.cmd --filter @krovex/api build` — Compila il backend Fastify
- `dotnet test apps/helper.tests/Krovex.Helper.Tests.csproj` — Esegue i test del `.NET 8` Helper
