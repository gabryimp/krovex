import { useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  WifiOff,
  Zap,
} from 'lucide-react';
import type { DesktopAuthState } from '@krovex/shared';
import { useAppStore } from '@/store/useAppStore';

interface AuthGateProps {
  authState: DesktopAuthState;
  onAuthChange: (next: DesktopAuthState) => void;
}

export function AuthGate({ authState, onAuthChange }: AuthGateProps) {
  const lang = useAppStore((s) => s.settings.language);
  const isIt = lang === 'it';

  const [authMode, setAuthMode] = useState<'account' | 'key'>('key');
  const [email, setEmail] = useState(authState.user?.email ?? '');
  const [password, setPassword] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.krovex) return;
    setBusy(true);
    setKeyError(null);
    try {
      const next = await window.krovex.auth.login(email.trim(), password);
      onAuthChange(next);
    } finally {
      setBusy(false);
    }
  };

  const handleActivateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.krovex || !licenseKey.trim()) return;
    setBusy(true);
    setKeyError(null);
    try {
      const res = await window.krovex.license.activate(licenseKey.trim());
      if (!res.ok) {
        setKeyError(res.error ?? 'Chiave licenza non valida.');
      } else {
        const next = await window.krovex.auth.getState();
        onAuthChange(next);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRetryOnline = async () => {
    if (!window.krovex) return;
    setBusy(true);
    try {
      const next = await window.krovex.auth.heartbeat();
      onAuthChange(next);
    } finally {
      setBusy(false);
    }
  };

  const handleOpenWeb = () => {
    void window.krovex?.auth.openWebLogin();
  };

  const isOffline = authState.status === 'OFFLINE';
  const isRevoked = authState.status === 'REVOKED';
  const isNoLicense = authState.status === 'NO_ACTIVE_LICENSE';

  return (
    <div className="kx-tech-grid relative flex flex-1 items-center justify-center overflow-y-auto bg-kx-bg p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-kx-accent/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-kx-success/[0.06] blur-[120px]"
      />
      <div className="kx-hardware-card relative z-10 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-kx-border-strong shadow-kx-modal md:grid-cols-12">
        {/* Left Branding Panel */}
        <div className="relative flex flex-col justify-between overflow-hidden border-b border-kx-border bg-gradient-to-br from-[#131620] via-[#0B0C11] to-[#1A0A08] p-8 md:col-span-5 md:border-b-0 md:border-r">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-kx-accent/60 to-transparent"
          />
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-kx bg-kx-accent text-base font-bold text-white shadow-kx-accent">
                <svg viewBox="0 0 16 16" className="h-5 w-5 fill-white" aria-hidden="true">
                  <path d="M3.5 2.5h2.4v4.4l4.1-4.4h3L8.3 7.7l4.9 5.8h-3.1L5.9 8.7v4.8H3.5V2.5z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold tracking-[0.14em] text-white">KROVEX</p>
                <p className="font-mono text-[10px] tracking-wider text-kx-muted">
                  ESPORTS HARDWARE SUITE
                </p>
              </div>
            </div>

            <h1 className="mt-6 text-2xl font-bold tracking-tight text-white">
              {isIt ? 'Accesso Riservato ai Membri' : 'Members-Only Access'}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-kx-muted">
              {isIt
                ? 'Accedi con il tuo account Krovex verificato e una licenza attiva per sbloccare tutti i moduli di ottimizzazione.'
                : 'Sign in with your verified Krovex account and an active license to unlock all optimization modules.'}
            </p>
          </div>

          <ul className="mt-8 space-y-2.5 text-xs text-kx-muted">
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-kx-success" />
              <span>{isIt ? '100% FiveM PC-Check & Vanguard Safe' : '100% FiveM PC-Check & Vanguard Safe'}</span>
            </li>
            <li className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-kx-accent" />
              <span>{isIt ? 'Token Ed25519 + Windows DPAPI + HWID' : 'Ed25519 Token + Windows DPAPI + HWID'}</span>
            </li>
            <li className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-kx-accent" />
              <span>{isIt ? '92 Tweak Reversibili & AI Auto-Config' : '92 Reversible Tweaks & AI Auto-Config'}</span>
            </li>
          </ul>
        </div>

        {/* Right Auth Panel */}
        <div className="flex flex-col justify-center p-8 md:col-span-7">
          {isOffline ? (
            <div className="space-y-4 text-center">
              <WifiOff className="mx-auto h-10 w-10 text-kx-warning" />
              <h2 className="text-lg font-semibold text-white">
                {isIt ? 'Connessione al server richiesta' : 'Server Connection Required'}
              </h2>
              <p className="text-xs text-kx-muted">
                {authState.errorMessage ??
                  (isIt
                    ? 'Krovex richiede una connessione attiva al server per verificare la tua licenza.'
                    : 'Krovex requires an active server connection to verify your license.')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRetryOnline()}
                  className="inline-flex h-10 items-center gap-2 rounded-kx bg-kx-accent px-5 text-xs font-semibold text-white hover:bg-kx-accent-hover disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                  {isIt ? 'Riprova Connessione' : 'Retry Connection'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (!window.krovex?.auth) return;
                    const st = await window.krovex.auth.logout();
                    onAuthChange(st);
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-kx border border-kx-border-strong bg-kx-bg px-4 text-xs font-semibold text-kx-muted hover:border-kx-accent hover:text-white"
                >
                  {isIt ? 'Cambia Account / Chiave' : 'Switch Account / Key'}
                </button>
              </div>
            </div>
          ) : isRevoked ? (
            <div className="space-y-4 text-center">
              <AlertTriangle className="mx-auto h-10 w-10 text-kx-danger" />
              <h2 className="text-lg font-semibold text-white">
                {isIt ? 'Licenza Revocata o Scaduta' : 'License Revoked or Expired'}
              </h2>
              <p className="text-xs text-kx-muted">{authState.errorMessage}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenWeb}
                  className="inline-flex h-10 items-center gap-2 rounded-kx border border-kx-border-strong bg-kx-bg px-5 text-xs font-semibold text-white hover:border-kx-accent"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-kx-accent" />
                  {isIt ? 'Apri Portale Account' : 'Open Account Portal'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (!window.krovex?.auth) return;
                    const st = await window.krovex.auth.logout();
                    onAuthChange(st);
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-kx bg-kx-accent px-4 text-xs font-semibold text-white hover:bg-kx-accent-hover"
                >
                  {isIt ? 'Esci / Inserisci Nuova Chiave' : 'Sign Out / Enter New Key'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Mode Switcher: Direct License Key vs Krovex Account */}
              <div className="flex rounded-kx border border-kx-border bg-kx-bg p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('key');
                    setKeyError(null);
                  }}
                  className={`flex-1 rounded py-2 font-semibold transition-colors ${
                    authMode === 'key' ? 'bg-kx-accent text-white' : 'text-kx-muted hover:text-white'
                  }`}
                >
                  {isIt ? 'Chiave Licenza' : 'License Key'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('account');
                    setKeyError(null);
                  }}
                  className={`flex-1 rounded py-2 font-semibold transition-colors ${
                    authMode === 'account' ? 'bg-kx-accent text-white' : 'text-kx-muted hover:text-white'
                  }`}
                >
                  {isIt ? 'Account Krovex' : 'Krovex Account'}
                </button>
              </div>

              <div>
                <h2 className="text-lg font-semibold text-white">
                  {authMode === 'key'
                    ? isIt
                      ? 'Attiva con Chiave Licenza'
                      : 'Activate with License Key'
                    : isNoLicense
                      ? isIt
                        ? 'Licenza Attiva Richiesta'
                        : 'Active License Required'
                      : isIt
                        ? 'Accedi a Krovex Desktop'
                        : 'Sign in to Krovex Desktop'}
                </h2>
                <p className="mt-1 text-xs text-kx-muted">
                  {authMode === 'key'
                    ? isIt
                      ? 'Inserisci la chiave licenza (es. XXXX-XXXX-XXXX-XXXX) generata da /admin o ricevuta via email.'
                      : 'Enter your license key (XXXX-XXXX-XXXX-XXXX) to unlock Krovex Desktop immediately.'
                    : isNoLicense
                      ? isIt
                        ? 'Il tuo account è registrato ma non ha una chiave riscattata. Riscattala su krovex.gg/account e poi accedi.'
                        : 'Your account has no active license yet. Redeem a key on krovex.gg/account and sign in again.'
                      : isIt
                        ? 'Inserisci le credenziali del tuo account oppure usa l’accesso 1-click dal sito web.'
                        : 'Enter your account credentials or use 1-click sign-in from the web portal.'}
                </p>
              </div>

              {(keyError || authState.errorMessage) && (
                <div className="rounded-kx border border-kx-danger/40 bg-kx-danger-muted px-3.5 py-2.5 text-xs text-kx-danger">
                  {keyError ?? authState.errorMessage}
                </div>
              )}

              {authMode === 'key' ? (
                <form onSubmit={(e) => void handleActivateKey(e)} className="space-y-3">
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-kx-accent" />
                    <input
                      type="text"
                      required
                      value={licenseKey}
                      onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                      placeholder="XXXX-XXXX-XXXX-XXXX"
                      className="h-11 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 font-mono text-sm tracking-widest uppercase text-white focus:border-kx-accent focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || licenseKey.trim().length < 16}
                    className="h-10 w-full rounded-kx bg-kx-accent text-xs font-semibold text-white transition-colors hover:bg-kx-accent-hover disabled:opacity-50"
                  >
                    {busy ? '...' : isIt ? 'Attiva Chiave e Sblocca Krovex' : 'Activate Key & Unlock Krovex'}
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-kx-muted" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email"
                      className="h-10 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 text-xs text-white focus:border-kx-accent focus:outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-kx-muted" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="h-10 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 text-xs text-white focus:border-kx-accent focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-10 w-full rounded-kx bg-kx-accent text-xs font-semibold text-white transition-colors hover:bg-kx-accent-hover disabled:opacity-50"
                  >
                    {busy ? '...' : isIt ? 'Accedi e Sblocca Krovex' : 'Sign In & Unlock Krovex'}
                  </button>
                </form>
              )}

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-kx-border" />
                <span className="px-3 font-mono text-[10px] uppercase text-kx-subtle">
                  {isIt ? 'oppure' : 'or'}
                </span>
                <div className="flex-1 border-t border-kx-border" />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleOpenWeb}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-kx border border-kx-border-strong bg-kx-bg px-3 text-xs font-medium text-white hover:border-kx-accent"
                >
                  <Globe className="h-3.5 w-3.5 text-kx-accent" />
                  {isIt ? 'Accedi dal Sito Web' : 'Sign in via Website'}
                </button>
                <button
                  type="button"
                  onClick={handleOpenWeb}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs font-medium text-kx-muted hover:border-kx-accent hover:text-white"
                >
                  <KeyRound className="h-3.5 w-3.5 text-kx-success" />
                  {isIt ? 'Registrati / Riscatta Chiave' : 'Register / Redeem Key'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
