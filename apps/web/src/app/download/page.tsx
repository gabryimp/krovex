'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  HardDrive,
  KeyRound,
  Lock,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useWebLang } from '@/components/LanguageContext';
import { trackWebEvent } from '@/components/AnalyticsTracker';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'https://krovex-api.onrender.com';
const SESSION_KEY = 'krovex_web_session_token';
const INSTALLER_FILENAME = 'Krovex-Setup-0.1.0.exe';
const INSTALLER_SIZE = '93.49 MB';
const INSTALLER_SHA256 = '584B2C09AEB5700FADB854C212F7C2C44B53FA3A9F11F80A7E9583FC5A1E7910';

interface PublicBanner {
  latestVersion: string;
  changelog: string;
  updatedAt: string;
}

export default function DownloadPage() {
  const { copy, lang } = useWebLang();
  const isIt = lang === 'it';
  const [copied, setCopied] = useState(false);
  const [authStatus, setAuthStatus] = useState<'loading' | 'guest' | 'no_license' | 'customer'>('loading');
  const [release, setRelease] = useState<PublicBanner>({
    latestVersion: '0.2.0',
    changelog:
      '- Hard Gate Always-Online & Account Auth (Ed25519 + DPAPI)\n- AI Auto-Config Engine (hardware, games & DNS)\n- 92 Reversible Windows Tweaks with DPAPI Backup\n- FiveM PC-Check Guard (11 monitored services + Defender)\n- Hardware Tuning (GPU Power, Fan Curve, PCIe MSI & Mouse Polling Lab)\n- Ghost Devices Cleaner & Smart Game Boost Launcher\n- Full 6-language support (IT, EN, ES, FR, DE, PT)',
    updatedAt: new Date().toISOString(),
  });

  useEffect(() => {
    fetch(`${API_URL}/v1/public/banner`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: PublicBanner | null) => {
        if (data?.latestVersion) setRelease(data);
      })
      .catch(() => {});

    const tok = typeof window !== 'undefined' ? localStorage.getItem(SESSION_KEY) : null;
    fetch(`${API_URL}/v1/auth/me`, {
      headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { hasActiveLicense?: boolean; user?: { emailVerified?: boolean } } | null) => {
        if (!data) setAuthStatus('guest');
        else if (data.hasActiveLicense && data.user?.emailVerified) setAuthStatus('customer');
        else setAuthStatus('no_license');
      })
      .catch(() => setAuthStatus('guest'));
  }, []);

  const copyHash = async () => {
    await navigator.clipboard.writeText(INSTALLER_SHA256);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSecureDownload = async () => {
    const tok = localStorage.getItem(SESSION_KEY);
    trackWebEvent('download', INSTALLER_FILENAME);
    try {
      const res = await fetch(`${API_URL}/v1/downloads/ticket`, {
        method: 'POST',
        headers: tok ? { Authorization: `Bearer ${tok}` } : {},
        credentials: 'include',
      });
      const data = (await res.json()) as { ok?: boolean; downloadUrl?: string };
      if (res.ok && data.downloadUrl) {
        window.location.href = `${API_URL}${data.downloadUrl}`;
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-16">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-kx-success/40 bg-kx-success-muted px-3 py-1 font-mono text-[11px] font-semibold text-kx-success">
          <FileCheck2 className="h-3.5 w-3.5" />
          SHA-256 VERIFIED · WINDOWS 10 / 11 X64
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {copy.download.title}
        </h1>
        <p className="mt-2 text-sm text-kx-muted">{copy.download.subtitle}</p>
      </div>

      {/* Main Hardware Download Card */}
      <div className="kx-card-glow rounded-2xl border border-kx-accent/45 border-t-white/20 bg-gradient-to-b from-[#171215] to-[#111318] p-7 shadow-[0_0_50px_-16px_rgba(255,75,43,0.4)]">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-kx-accent-muted px-2.5 py-0.5 font-mono text-[11px] font-bold text-kx-accent">
                v{release.latestVersion} · Stable Beta
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-kx-bg px-2 py-0.5 font-mono text-[11px] text-kx-muted">
                <HardDrive className="h-3 w-3" />
                {INSTALLER_SIZE}
              </span>
            </div>
            <h2 className="mt-3 font-mono text-lg font-bold text-white">{INSTALLER_FILENAME}</h2>
            <p className="mt-1 text-xs text-kx-muted">{copy.download.installerDesc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {authStatus === 'customer' ? (
              <button
                type="button"
                onClick={() => void handleSecureDownload()}
                className="kx-btn-shimmer inline-flex items-center gap-2 rounded-kx bg-kx-accent px-6 py-3.5 text-sm font-bold text-white shadow-[0_0_30px_-4px_rgba(255,75,43,0.75)] hover:bg-kx-accent-hover"
              >
                <Download className="h-4 w-4" />
                {copy.download.downloadBtn}
              </button>
            ) : authStatus === 'no_license' ? (
              <Link
                href="/account"
                className="kx-btn-shimmer inline-flex items-center gap-2 rounded-kx bg-kx-accent px-5 py-3.5 text-sm font-bold text-white hover:bg-kx-accent-hover"
              >
                <KeyRound className="h-4 w-4" />
                {isIt ? 'Riscatta Chiave per Scaricare' : 'Redeem Key to Download'}
              </Link>
            ) : (
              <Link
                href="/account"
                className="kx-btn-shimmer inline-flex items-center gap-2 rounded-kx bg-kx-accent px-5 py-3.5 text-sm font-bold text-white hover:bg-kx-accent-hover"
              >
                <Lock className="h-4 w-4" />
                {isIt ? 'Area Cliente — Accedi per Scaricare' : 'Customer Area — Sign In to Download'}
              </Link>
            )}
            <a
              href="https://www.virustotal.com/gui/home/search"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-kx border border-white/15 bg-kx-bg px-4 py-3.5 text-xs font-semibold text-white hover:border-kx-accent/60"
            >
              <ExternalLink className="h-3.5 w-3.5 text-kx-accent" />
              VirusTotal
            </a>
          </div>
        </div>

        {authStatus !== 'customer' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-kx border border-kx-warning/35 bg-kx-warning-muted/25 px-4 py-2.5 text-xs text-kx-warning">
            <span className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              {isIt
                ? 'Il download dell’installer è riservato ai clienti Krovex con licenza attiva.'
                : 'Installer download is exclusive to Krovex customers with an active license.'}
            </span>
            <Link href="/pricing" className="font-semibold underline hover:text-white">
              {isIt ? 'Vedi i Piani' : 'View Plans'}
            </Link>
          </div>
        )}

        {/* SHA-256 Verification Box */}
        <div id="checksum" className="mt-6 rounded-kx border border-white/10 bg-kx-bg p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium text-kx-muted">{copy.download.checksumLabel}</p>
            <button
              type="button"
              onClick={() => void copyHash()}
              className="inline-flex items-center gap-1 rounded border border-kx-border bg-kx-surface px-2.5 py-1 text-[11px] font-medium text-white hover:border-kx-accent"
            >
              {copied ? <Check className="h-3 w-3 text-kx-success" /> : <Copy className="h-3 w-3" />}
              {copied ? copy.download.copied : copy.download.copyHash}
            </button>
          </div>
          <p className="mt-2 break-all font-mono text-[11px] text-kx-text">{INSTALLER_SHA256}</p>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-kx-success">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{copy.download.safeNote}</span>
        </div>
      </div>

      {/* 3-Step Quick Install Guide */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(isIt
          ? [
              { n: '01', title: 'Scarica il Setup', desc: 'Avvia Krovex-Setup-0.1.0.exe (include uninstaller pulito).' },
              { n: '02', title: 'Accedi o Riscatta Chiave', desc: 'Entra con il tuo account Krovex o clicca “Apri Krovex Desktop” da /account.' },
              { n: '03', title: 'Avvia AI Auto-Config', desc: 'Applica il profilo migliore per i tuoi giochi con backup DPAPI automatico.' },
            ]
          : [
              { n: '01', title: 'Run the Installer', desc: 'Launch Krovex-Setup-0.1.0.exe (includes full clean uninstaller).' },
              { n: '02', title: 'Sign In & Activate', desc: 'Log in with your Krovex account or use 1-click sign-in from /account.' },
              { n: '03', title: 'Run AI Auto-Config', desc: 'Apply the safest profile for your games with automatic DPAPI backup.' },
            ]
        ).map((step) => (
          <div key={step.n} className="rounded-xl border border-white/10 bg-[#111318]/90 p-5">
            <span className="font-mono text-xs font-bold text-kx-accent">{step.n}</span>
            <h3 className="mt-2 text-sm font-bold text-white">{step.title}</h3>
            <p className="mt-1 text-xs text-kx-muted">{step.desc}</p>
          </div>
        ))}
      </div>

      {/* Release Changelog + System Requirements */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        <div className="rounded-xl border border-white/10 bg-[#111318]/90 p-6 md:col-span-7">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Terminal className="h-4 w-4 text-kx-accent" />
            {copy.download.releaseNotes} (v{release.latestVersion})
          </h3>
          <pre className="mt-3 whitespace-pre-wrap font-mono text-xs leading-relaxed text-kx-muted">
            {release.changelog}
          </pre>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#111318]/90 p-6 md:col-span-5">
          <h3 className="text-sm font-bold text-white">{copy.download.sysReq}</h3>
          <ul className="mt-3 space-y-2 text-xs text-kx-muted">
            <li>• Windows 10 64-bit (Build 19041+) / Windows 11</li>
            <li>• {isIt ? 'Account Amministratore (UAC solo per tweak)' : 'Administrator account (UAC for system tweaks)'}</li>
            <li>• .NET 8 Desktop Runtime ({isIt ? 'incluso nel setup' : 'bundled in setup'})</li>
            <li>• 200 MB {isIt ? 'spazio libero su disco' : 'free disk space'}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
