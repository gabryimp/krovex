# Krovex

> **Less latency. More control.**

Professional Windows gaming optimization suite, reversible tweak engine, and licensing platform.

## Monorepo Structure

```
krovex/
├── apps/
│   ├── desktop/   # Electron + React + TypeScript + Tailwind + Framer Motion + Zustand
│   ├── helper/    # C# .NET 8 elevated Windows helper / service (Module 3+)
│   ├── api/       # Node.js + Fastify licensing & telemetry backend (Module 6+)
│   └── web/       # Next.js marketing site, user portal & admin panel (Module 10+)
└── packages/
    └── shared/    # Shared TypeScript types and Zod schemas
```

## Quick Start (Module 1)

```powershell
# Install dependencies (use pnpm.cmd in PowerShell if script execution is restricted)
pnpm.cmd install

# Build shared package
pnpm.cmd build:shared

# Start desktop app in development mode
pnpm.cmd dev:desktop
```

## Development Commands

- `pnpm.cmd dev:desktop` — Run Electron + Vite dev server
- `pnpm.cmd build:desktop` — Production build of shared + desktop app
- `pnpm.cmd typecheck` — Strict TypeScript check across all workspaces
- `dotnet build apps/helper/Krovex.Helper.csproj` — Build the .NET 8 helper
