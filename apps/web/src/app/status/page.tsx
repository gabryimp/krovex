'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  Download,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'https://krovex-api.onrender.com';
const INSTALLER_VERSION = '0.1.0';
const INSTALLER_SHA256 = '646BFAD847128DC572860A56BCBE3335DC9FC83BE5209455A949BA4F8C9C4E7E';

export default function StatusPage() {
  const [apiState, setApiState] = useState<'checking' | 'online' | 'offline'>('checking');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  const checkHealth = async () => {
    setApiState('checking');
    const started = performance.now();
    try {
      const res = await fetch(`${API_URL}/health`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      const elapsed = Math.round(performance.now() - started);
      setLatencyMs(elapsed);
      setApiState(res.ok ? 'online' : 'offline');
    } catch {
      setLatencyMs(null);
      setApiState('offline');
    } finally {
      setCheckedAt(new Date().toLocaleTimeString('it-IT'));
    }
  };

  useEffect(() => {
    void checkHealth();
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-kx-accent/35 bg-kx-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-kx-accent">
            <Activity className="h-3.5 w-3.5" />
            System Status
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
            Stato Servizi Krovex
          </h1>
          <p className="mt-1 text-sm text-kx-muted">
            Monitoraggio live dell&apos;infrastruttura licensing API, sito web e release Desktop.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void checkHealth()}
          className="inline-flex items-center gap-2 rounded-kx border border-kx-border bg-kx-surface px-4 py-2 text-xs font-medium text-kx-text hover:bg-kx-surface-hover"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${apiState === 'checking' ? 'animate-spin' : ''}`} />
          Aggiorna
        </button>
      </div>

      <div className="space-y-4">
        {/* API Status */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
          <div className="flex items-center gap-3">
            <Server className="h-5 w-5 text-kx-accent" />
            <div>
              <h2 className="text-sm font-bold text-white">Licensing &amp; Auth API</h2>
              <p className="font-mono text-xs text-kx-muted">{API_URL}/health</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {latencyMs !== null && (
              <span className="rounded bg-kx-bg px-2 py-1 font-mono text-xs text-kx-muted">
                {latencyMs} ms
              </span>
            )}
            {apiState === 'online' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Online
              </span>
            ) : apiState === 'offline' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                <XCircle className="h-3.5 w-3.5" />
                Offline / Standby
              </span>
            ) : (
              <span className="rounded-full border border-kx-border bg-kx-bg px-3 py-1 text-xs text-kx-muted">
                Verifica...
              </span>
            )}
          </div>
        </div>

        {/* Web Status */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Web Portal &amp; Mega Guida Docs</h2>
              <p className="text-xs text-kx-muted">Dashboard clienti, /docs (145 schede), /download</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Operativo
          </span>
        </div>

        {/* Installer Release */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
          <div className="flex items-center gap-3">
            <Download className="h-5 w-5 text-kx-accent" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Ultima Release Desktop: v{INSTALLER_VERSION}
              </h2>
              <p className="break-all font-mono text-[11px] text-kx-muted">
                SHA-256: {INSTALLER_SHA256}
              </p>
            </div>
          </div>
          <Link
            href="/download"
            className="rounded-kx bg-kx-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-kx-accent-hover"
          >
            Download
          </Link>
        </div>
      </div>

      {checkedAt && (
        <p className="mt-5 text-center font-mono text-[11px] text-kx-muted">
          Ultimo controllo: {checkedAt} · Su Render Free il primo risveglio può richiedere 20–50s.
        </p>
      )}
    </div>
  );
}
