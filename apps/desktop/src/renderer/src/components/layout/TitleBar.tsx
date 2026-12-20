import { useEffect, useState } from 'react';
import { Copy, Cpu, Minus, Power, Square, Wifi, X, Zap } from 'lucide-react';
import { LiveDot } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { useTelemetryStore } from '@/store/useTelemetryStore';

export function TitleBar() {
  const version = useAppStore((s) => s.appInfo.version);
  const showcaseMode = useAppStore((s) => s.appInfo.showcaseMode);
  const licenseStatus = useAppStore((s) => s.license.status);
  const boostActive = useAppStore((s) => s.boostActive);
  const latest = useTelemetryStore((s) => s.latest);
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!window.krovex) return;
    void window.krovex.window.getState().then((s) => setIsMaximized(s.isMaximized));
    return window.krovex.window.onStateChange((s) => setIsMaximized(s.isMaximized));
  }, []);

  return (
    <header className="app-drag relative flex h-11 shrink-0 select-none items-center justify-between border-b border-kx-border/90 bg-[#07080B]/95 px-4 backdrop-blur-md">
      {/* Subtle top hardware specular hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-kx-accent/45 to-transparent"
      />

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex h-6 w-6 items-center justify-center rounded-[6px] bg-kx-accent shadow-kx-accent-sm">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-white" aria-hidden="true">
              <path d="M3.5 2.5h2.4v4.4l4.1-4.4h3L8.3 7.7l4.9 5.8h-3.1L5.9 8.7v4.8H3.5V2.5z" />
            </svg>
          </div>
          <span className="text-sm font-bold tracking-[0.1em] text-white">KROVEX</span>
        </div>

        <span className="tabular-nums-mono rounded border border-kx-border-strong/70 bg-kx-surface px-1.5 py-0.5 text-[10px] text-kx-muted">
          v{version}
        </span>

        <span className="hidden items-center gap-1.5 rounded-md border border-kx-border/80 bg-kx-surface/70 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-kx-muted sm:inline-flex">
          <LiveDot
            color={licenseStatus === 'ACTIVE' ? 'success' : 'muted'}
            pulse={licenseStatus === 'ACTIVE'}
          />
          {licenseStatus === 'ACTIVE' ? 'Licensed' : 'Preview'}
        </span>

        {boostActive && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-kx-success/40 bg-kx-success-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-kx-success shadow-kx-success">
            <Zap className="h-3 w-3 fill-kx-success" />
            Boost Active
          </span>
        )}

        {showcaseMode && (
          <span
            title="Modalità Showcase attiva: tutte le azioni sono simulate in memoria senza modificare Windows"
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300"
          >
            SHOWCASE · DRY-RUN
          </span>
        )}
      </div>

      {/* Live Hardware Telemetry Mini-HUD */}
      {latest && (
        <div className="hidden items-center gap-3 rounded-full border border-kx-border/80 bg-kx-surface/75 px-3 py-1 text-[10px] tabular-nums-mono text-kx-muted md:flex">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3 w-3 text-kx-accent" />
            <span>CPU</span>
            <span className="font-semibold text-kx-text">{Math.round(latest.cpuTotal)}%</span>
          </span>
          <span className="h-3 w-[1px] bg-kx-border" />
          <span className="inline-flex items-center gap-1.5">
            <span>RAM</span>
            <span className="font-semibold text-kx-text">
              {latest.ramUsedGb.toFixed(1)} GB
            </span>
          </span>
          {latest.pingMs !== null && latest.pingMs !== undefined && (
            <>
              <span className="h-3 w-[1px] bg-kx-border" />
              <span className="inline-flex items-center gap-1.5">
                <Wifi className="h-3 w-3 text-kx-success" />
                <span className="font-semibold text-kx-success">
                  {Math.round(latest.pingMs)} ms
                </span>
              </span>
            </>
          )}
        </div>
      )}

      <div className="app-no-drag flex items-center gap-1">
        <button
          type="button"
          title="Chiudi Krovex permanentemente (esci anche dalla Tray)"
          aria-label="Chiudi Krovex permanentemente"
          onClick={() => void window.krovex?.window.quit()}
          className="flex h-7 items-center gap-1 rounded px-2 text-[10px] font-medium text-kx-muted transition-colors hover:bg-red-500/15 hover:text-red-400"
        >
          <Power className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Esci</span>
        </button>
        <button
          type="button"
          onClick={() => void window.krovex?.window.minimize()}
          aria-label="Minimize window"
          className="flex h-7 w-9 items-center justify-center rounded-md text-kx-muted transition-colors hover:bg-kx-surface-hover hover:text-kx-text"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void window.krovex?.window.toggleMaximize()}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
          className="flex h-7 w-9 items-center justify-center rounded-md text-kx-muted transition-colors hover:bg-kx-surface-hover hover:text-kx-text"
        >
          {isMaximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
        </button>
        <button
          type="button"
          onClick={() => void window.krovex?.window.close()}
          aria-label="Close window"
          className="flex h-7 w-9 items-center justify-center rounded-md text-kx-muted transition-colors hover:bg-kx-danger hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
