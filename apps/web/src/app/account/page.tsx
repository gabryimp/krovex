'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Fan,
  KeyRound,
  Laptop,
  LifeBuoy,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  XCircle,
  Zap,
} from 'lucide-react';
import { useWebLang } from '@/components/LanguageContext';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'https://krovex-api.onrender.com';
const SESSION_KEY = 'krovex_web_session_token';

interface AuthUser {
  id: string;
  email: string;
  username: string;
  discordConnected: boolean;
  emailVerified: boolean;
}

interface UserLicense {
  id: string;
  keyMasked: string;
  plan: string;
  status: string;
  expiresAt: string | null;
  maxDevices: number;
  devices?: Array<{ id: string; label: string; lastSeen: string }>;
}

interface RemoteDeviceView {
  online: boolean;
  device: {
    deviceLabel: string;
    cpuPercent: number;
    gpuTempC: number;
    gpuPowerW: number;
    pingMs: number;
    boostActive: boolean;
    fiveMReady: boolean;
    lastSeenAt: string;
    pendingCount: number;
  } | null;
}

interface SupportTicketReply {
  id: string;
  sender: 'customer' | 'staff';
  author: string;
  message: string;
  createdAt: string;
}

interface SupportTicket {
  id: string;
  category: 'fivem' | 'install' | 'license' | 'performance' | 'billing';
  subject: string;
  status: 'OPEN' | 'ANSWERED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
  replies: SupportTicketReply[];
}

type PortalTab = 'overview' | 'remote' | 'tickets' | 'devices';

export default function AccountPage() {
  const { copy, lang } = useWebLang();
  const isIt = lang === 'it';

  const [portalTab, setPortalTab] = useState<PortalTab>('overview');

  useEffect(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'remote' || tabParam === 'tickets' || tabParam === 'devices' || tabParam === 'overview') {
        setPortalTab(tabParam);
      }
    } catch {
      // ignore
    }
  }, []);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('fivem');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [ticketNotice, setTicketNotice] = useState<string | null>(null);

  // Auth state
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [licenses, setLicenses] = useState<UserLicense[]>([]);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'verify'>('login');

  // Form inputs
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Redeem key state
  const [redeemKey, setRedeemKey] = useState('');
  const [redeemMsg, setRedeemMsg] = useState<string | null>(null);

  // Cloud Remote & Support state
  const [remote, setRemote] = useState<RemoteDeviceView | null>(null);
  const [remoteMsg, setRemoteMsg] = useState<string | null>(null);
  const [supportCode, setSupportCode] = useState<{ code: string; expiresAt: string } | null>(null);

  const activeLicense =
    licenses.find(
      (l) => l.status === 'ACTIVE' && (!l.expiresAt || new Date(l.expiresAt).getTime() > Date.now())
    ) ?? null;

  const authHeaders = (tok?: string | null): Record<string, string> => {
    const activeTok = tok ?? token;
    return activeTok
      ? { 'content-type': 'application/json', Authorization: `Bearer ${activeTok}` }
      : { 'content-type': 'application/json' };
  };

  const loadMe = async (tok: string | null) => {
    try {
      const res = await fetch(`${API_URL}/v1/auth/me`, {
        headers: authHeaders(tok),
        credentials: 'include',
      });
      if (!res.ok) {
        if (tok) localStorage.removeItem(SESSION_KEY);
        setToken(null);
        setUser(null);
        setLicenses([]);
      } else {
        const data = (await res.json()) as { user: AuthUser; licenses: UserLicense[] };
        setUser(data.user);
        setLicenses(data.licenses ?? []);
        if (!data.user.emailVerified) {
          setEmail(data.user.email);
          setAuthTab('verify');
        } else {
          fetch(`${API_URL}/v1/tickets/mine`, { headers: authHeaders(tok), credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .then((td: { tickets?: SupportTicket[] } | null) => {
              if (td?.tickets) setTickets(td.tickets);
            })
            .catch(() => {});
        }
      }
    } catch {
      // keep existing state if API temporarily unreachable
    } finally {
      setLoadingAuth(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlError = params.get('error');
    if (urlError) {
      setAuthError(
        isIt
          ? `Accesso Discord non riuscito (${urlError}). Riprova.`
          : `Discord login failed (${urlError}). Please try again.`
      );
      window.history.replaceState({}, '', '/account');
    }
    const urlToken = params.get('token');
    if (urlToken) {
      localStorage.setItem(SESSION_KEY, urlToken);
      window.history.replaceState({}, '', '/account');
      setToken(urlToken);
      void loadMe(urlToken);
      return;
    }
    const saved = localStorage.getItem(SESSION_KEY);
    setToken(saved);
    void loadMe(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      const res = await fetch(`${API_URL}/v1/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), username: username.trim(), password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sessionToken?: string;
        user?: AuthUser;
        verificationRequired?: boolean;
        devVerificationCode?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setAuthError(data.message ?? data.error ?? 'Registration failed.');
        return;
      }
      if (data.sessionToken) {
        localStorage.setItem(SESSION_KEY, data.sessionToken);
        setToken(data.sessionToken);
      }
      if (data.user) setUser(data.user);
      if (data.verificationRequired === false) {
        setAuthInfo(
          isIt
            ? 'Account creato! Ora riscatta la tua chiave KRVX-... ricevuta su Discord per sbloccare Krovex Desktop.'
            : 'Account created! Redeem your KRVX-... key from Discord to unlock Krovex Desktop.'
        );
        return;
      }
      if (data.devVerificationCode) setDevCodeHint(data.devVerificationCode);
      setAuthTab('verify');
      setAuthInfo(
        isIt
          ? 'Account creato! Inserisci il codice a 6 cifre inviato alla tua email per verificare l’account.'
          : 'Account created! Enter the 6-digit verification code sent to your email.'
      );
    } catch {
      setAuthError(isIt ? 'Impossibile raggiungere il server API Krovex.' : 'Could not reach Krovex API.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError(null);
    try {
      const res = await fetch(`${API_URL}/v1/auth/verify-email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: (user?.email ?? email).trim(), code: verifyCode.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; sessionToken?: string; message?: string; error?: string };
      if (!res.ok) {
        setAuthError(data.message ?? data.error ?? 'Invalid code.');
        return;
      }
      const nextTok = data.sessionToken ?? token;
      if (nextTok) {
        localStorage.setItem(SESSION_KEY, nextTok);
        setToken(nextTok);
        await loadMe(nextTok);
      }
      setDevCodeHint(null);
      setAuthInfo(isIt ? 'Email verificata! Ora puoi riscattare la tua chiave.' : 'Email verified!');
    } catch {
      setAuthError('Could not reach Krovex API.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      const res = await fetch(`${API_URL}/v1/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sessionToken?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.sessionToken) {
        setAuthError(data.message ?? data.error ?? 'Invalid email or password.');
        return;
      }
      localStorage.setItem(SESSION_KEY, data.sessionToken);
      setToken(data.sessionToken);
      await loadMe(data.sessionToken);
    } catch {
      setAuthError(isIt ? 'Impossibile raggiungere il server API Krovex.' : 'Could not reach Krovex API.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch(`${API_URL}/v1/auth/logout`, {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
    }).catch(() => {});
    localStorage.removeItem(SESSION_KEY);
    setToken(null);
    setUser(null);
    setLicenses([]);
    setRemote(null);
    setSupportCode(null);
  };

  const handleRedeemKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!redeemKey.trim()) return;
    setBusy(true);
    setRedeemMsg(null);
    try {
      const res = await fetch(`${API_URL}/v1/licenses/redeem`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ key: redeemKey.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setRedeemMsg(data.message ?? data.error ?? 'Redeem failed.');
      } else {
        setRedeemKey('');
        setRedeemMsg(
          isIt
            ? 'Chiave riscattata e collegata in modo permanente al tuo account!'
            : 'License key redeemed and bound to your account!'
        );
        await loadMe(token);
      }
    } catch {
      setRedeemMsg('Could not reach Krovex API.');
    } finally {
      setBusy(false);
    }
  };

  const openDesktopDeepLink = async () => {
    try {
      const res = await fetch(`${API_URL}/v1/auth/desktop-code`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as { ok?: boolean; deepLink?: string };
      if (data.deepLink) {
        window.location.href = data.deepLink;
        setRemoteMsg(
          isIt
            ? 'Avvio Krovex Desktop con accesso sicuro 1-click...'
            : 'Launching Krovex Desktop with 1-click secure login...'
        );
      }
    } catch {
      setRemoteMsg('Could not generate desktop login link.');
    }
  };

  const handleSecureInstallerDownload = async () => {
    try {
      const res = await fetch(`${API_URL}/v1/downloads/ticket`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = (await res.json()) as { ok?: boolean; downloadUrl?: string; message?: string };
      if (res.ok && data.downloadUrl) {
        window.location.href = `${API_URL}${data.downloadUrl}`;
      } else {
        setRemoteMsg(data.message ?? 'Download non autorizzato.');
      }
    } catch {
      setRemoteMsg('Impossibile contattare il server download Krovex.');
    }
  };

  const handleResetHwid = async () => {
    if (!activeLicense) return;
    setBusy(true);
    setRemoteMsg(null);
    try {
      const res = await fetch(`${API_URL}/v1/license/reset-hwid`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ licenseId: activeLicense.id }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; removedDevices?: number };
      if (!res.ok) {
        setRemoteMsg(`Error: ${data.error ?? res.statusText}`);
      } else {
        setRemoteMsg(`HWID reset OK (${data.removedDevices ?? 0} device cleared).`);
        await loadMe(token);
      }
    } catch {
      setRemoteMsg('Could not reach Krovex API.');
    } finally {
      setBusy(false);
    }
  };

  const checkRemoteDevice = async () => {
    if (!activeLicense) return;
    setRemoteMsg(null);
    try {
      const res = await fetch(`${API_URL}/v1/remote/device/${encodeURIComponent(activeLicense.id)}`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const data = (await res.json()) as RemoteDeviceView;
        setRemote(data);
        setRemoteMsg(
          data.online
            ? isIt
              ? 'Connesso alla telemetria live di Krovex Desktop.'
              : 'Connected to live Krovex Desktop telemetry.'
            : isIt
              ? 'Il PC è attualmente offline.'
              : 'PC is currently offline.'
        );
        return;
      }
    } catch {
      // fallback
    }
    setRemoteMsg('Could not reach Krovex Remote API.');
  };

  const sendRemoteCommand = async (action: string, label: string) => {
    if (!activeLicense) return;
    try {
      const res = await fetch(`${API_URL}/v1/remote/command`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ licenseId: activeLicense.id, action }),
      });
      if (res.ok) {
        setRemoteMsg(`${isIt ? 'Comando inviato' : 'Command queued'}: ${label}`);
        return;
      }
    } catch {
      // ignore
    }
    setRemoteMsg('Could not send remote command.');
  };

  const generateSupportCode = async () => {
    if (!activeLicense) return;
    try {
      const res = await fetch(`${API_URL}/v1/remote/support/create`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ licenseId: activeLicense.id }),
      });
      if (res.ok) {
        const data = (await res.json()) as { code: string; expiresAt: string };
        setSupportCode(data);
        setRemoteMsg(
          isIt
            ? 'Codice assistenza 15 min generato. Condividilo solo con lo staff Krovex.'
            : '15-minute opt-in support code generated.'
        );
      }
    } catch {
      setRemoteMsg('Could not generate support code.');
    }
  };

  const revokeSupportCode = async () => {
    if (!supportCode) return;
    await fetch(`${API_URL}/v1/remote/support/revoke`, {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({ code: supportCode.code }),
    }).catch(() => {});
    setSupportCode(null);
    setRemoteMsg(isIt ? 'Accesso assistenza revocato subito.' : 'Support access revoked.');
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim()) return;
    setBusy(true);
    setTicketNotice(null);
    try {
      const res = await fetch(`${API_URL}/v1/tickets`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          category: ticketCategory,
          subject: ticketSubject.trim(),
          message: ticketMessage.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; ticket?: SupportTicket; error?: string };
      if (res.ok && data.ticket) {
        setTickets((prev) => [data.ticket!, ...prev]);
        setTicketSubject('');
        setTicketMessage('');
        setTicketNotice(isIt ? `Ticket ${data.ticket.id} aperto! Lo staff risponderà al più presto.` : `Ticket ${data.ticket.id} created!`);
      } else {
        setTicketNotice(
          isIt
            ? 'Errore apertura ticket: inserisci un oggetto (min 3 caratteri) e un messaggio (min 5 caratteri).'
            : `Could not create ticket (${data.error ?? res.statusText}).`
        );
      }
    } catch {
      setTicketNotice(isIt ? 'Errore di rete durante la creazione del ticket.' : 'Network error creating ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplyTicket = async (ticketId: string) => {
    const msg = (replyDrafts[ticketId] ?? '').trim();
    if (!msg || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/v1/tickets/${encodeURIComponent(ticketId)}/reply`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ message: msg }),
      });
      const data = (await res.json()) as { ok?: boolean; ticket?: SupportTicket; error?: string };
      if (res.ok && data.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === ticketId ? data.ticket! : t)));
        setReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
      } else {
        setTicketNotice(isIt ? 'Impossibile inviare la risposta.' : `Reply failed (${data.error ?? res.statusText}).`);
      }
    } catch {
      setTicketNotice(isIt ? 'Errore di rete durante l’invio della risposta.' : 'Network error sending reply.');
    } finally {
      setBusy(false);
    }
  };

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-24 text-center text-sm text-kx-muted">
        Loading Krovex Account...
      </div>
    );
  }

  // UNAUTHENTICATED OR UNVERIFIED VIEW
  if (!user || !user.emailVerified) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-14">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-kx-border-strong bg-kx-surface/90 shadow-2xl backdrop-blur-md md:grid-cols-12">
          {/* Left branding panel */}
          <div className="flex flex-col justify-between border-b border-kx-border bg-gradient-to-br from-[#14171F] via-kx-bg to-[#160A09] p-8 md:col-span-5 md:border-b-0 md:border-r">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-kx-accent/40 bg-kx-accent-muted px-3 py-1 font-mono text-[10px] font-semibold text-kx-accent">
                <Lock className="h-3 w-3" />
                KROVEX AUTH · ED25519
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">
                {isIt ? 'Accedi al tuo Account Krovex' : 'Sign in to Krovex Account'}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-kx-muted">
                {isIt
                  ? 'Registrati, verifica la tua email e riscatta la tua chiave monouso per sbloccare Krovex Desktop e il controllo remoto.'
                  : 'Create an account, verify your email, and redeem your single-use key to unlock Krovex Desktop and Cloud Remote.'}
              </p>
            </div>

            <ul className="mt-8 space-y-2.5 text-xs text-kx-muted">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-kx-success" />
                <span>{isIt ? 'Chiavi monouso HMAC-SHA256 non decrittabili' : 'Non-decryptable HMAC-SHA256 single-use keys'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-kx-accent" />
                <span>{isIt ? 'Accesso 1-click su Krovex Desktop (krovex://)' : '1-click Krovex Desktop sign-in (krovex://)'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-kx-accent" />
                <span>{isIt ? 'Cloud Remote + Reset HWID self-service' : 'Cloud Remote + Self-service HWID reset'}</span>
              </li>
            </ul>
          </div>

          {/* Right auth form */}
          <div className="p-8 md:col-span-7">
            {authTab !== 'verify' && (
              <div className="mb-6 flex rounded-kx border border-kx-border bg-kx-bg p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded py-2 font-semibold transition-colors ${
                    authTab === 'login' ? 'bg-kx-accent text-white' : 'text-kx-muted hover:text-white'
                  }`}
                >
                  {isIt ? 'Accedi' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded py-2 font-semibold transition-colors ${
                    authTab === 'register' ? 'bg-kx-accent text-white' : 'text-kx-muted hover:text-white'
                  }`}
                >
                  {isIt ? 'Crea Account' : 'Create Account'}
                </button>
              </div>
            )}

            {authError && (
              <div className="mb-4 rounded-kx border border-kx-danger/40 bg-kx-danger-muted px-3.5 py-2.5 text-xs text-kx-danger">
                {authError}
              </div>
            )}
            {authInfo && (
              <div className="mb-4 rounded-kx border border-kx-success/40 bg-kx-success-muted px-3.5 py-2.5 text-xs text-kx-success">
                {authInfo}
              </div>
            )}
            {devCodeHint && (
              <div className="mb-4 rounded-kx border border-kx-warning/40 bg-kx-warning-muted px-3.5 py-2.5 font-mono text-xs text-kx-warning">
                DEV MODE — Verification Code: <strong>{devCodeHint}</strong>
              </div>
            )}

            {authTab === 'verify' ? (
              <form onSubmit={(e) => void handleVerifyEmail(e)} className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    {isIt ? 'Verifica la tua Email' : 'Verify Your Email'}
                  </h2>
                  <p className="mt-1 text-xs text-kx-muted">
                    {isIt
                      ? `Inserisci il codice a 6 cifre inviato a ${user?.email ?? email}`
                      : `Enter the 6-digit code sent to ${user?.email ?? email}`}
                  </p>
                </div>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="h-11 w-full rounded-kx border border-kx-border bg-kx-bg px-4 text-center font-mono text-lg tracking-[0.35em] text-white focus:border-kx-accent focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || verifyCode.length !== 6}
                  className="kx-btn-shimmer h-10 w-full rounded-kx bg-kx-accent text-xs font-semibold text-white hover:bg-kx-accent-hover disabled:opacity-50"
                >
                  {isIt ? 'Verifica Email' : 'Verify Email'}
                </button>
              </form>
            ) : authTab === 'register' ? (
              <form onSubmit={(e) => void handleRegister(e)} className="space-y-3.5">
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-kx-muted" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={isIt ? 'Nome utente (es. gamer_pro)' : 'Username'}
                    className="h-10 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 text-xs text-white focus:border-kx-accent focus:outline-none"
                  />
                </div>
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
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isIt ? 'Password (min. 8 caratteri)' : 'Password (min 8 chars)'}
                    className="h-10 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 text-xs text-white focus:border-kx-accent focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="kx-btn-shimmer h-10 w-full rounded-kx bg-kx-accent text-xs font-semibold text-white hover:bg-kx-accent-hover disabled:opacity-50"
                >
                  {busy ? '...' : isIt ? 'Crea Account Krovex' : 'Create Krovex Account'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-3.5">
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
                  className="kx-btn-shimmer h-10 w-full rounded-kx bg-kx-accent text-xs font-semibold text-white hover:bg-kx-accent-hover disabled:opacity-50"
                >
                  {busy ? '...' : isIt ? 'Accedi' : 'Sign In'}
                </button>
              </form>
            )}

            {authTab !== 'verify' && (
              <div className="mt-5 border-t border-kx-border pt-5">
                <a
                  href={`${API_URL}/v1/auth/discord`}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-kx border border-[#5865F2]/50 bg-[#5865F2]/15 text-xs font-semibold text-white transition-colors hover:bg-[#5865F2]/30"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {isIt ? 'Continua con Discord' : 'Continue with Discord'}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // AUTHENTICATED AREA CLIENTE
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-kx-accent/40 bg-kx-accent-muted px-3 py-0.5 font-mono text-[10px] font-bold text-kx-accent">
            {isIt ? 'AREA CLIENTE KROVEX' : 'KROVEX CUSTOMER AREA'}
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {isIt ? `Bentornato, ${user.username}` : `Welcome back, ${user.username}`}
          </h1>
          <p className="mt-0.5 font-mono text-xs text-kx-muted">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeLicense && (
            <>
              <button
                type="button"
                onClick={() => void handleSecureInstallerDownload()}
                className="kx-btn-shimmer inline-flex h-9 items-center gap-1.5 rounded-kx bg-kx-accent px-4 text-xs font-bold text-white hover:bg-kx-accent-hover"
              >
                <Download className="h-3.5 w-3.5" />
                {isIt ? 'Scarica Krovex (.exe)' : 'Download Krovex (.exe)'}
              </button>
              <button
                type="button"
                onClick={() => void openDesktopDeepLink()}
                className="inline-flex h-9 items-center gap-1.5 rounded-kx border border-white/15 bg-kx-surface px-3.5 text-xs font-semibold text-white hover:border-kx-accent"
              >
                <Laptop className="h-3.5 w-3.5 text-kx-accent" />
                {isIt ? 'Apri App' : 'Open App'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex h-9 items-center gap-1.5 rounded-kx border border-kx-border-strong bg-kx-surface px-3 text-xs font-medium text-kx-muted hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            {isIt ? 'Esci' : 'Logout'}
          </button>
        </div>
      </div>

      {/* AREA CLIENTE TABS */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#111318]/90 p-1.5">
        {(
          [
            { id: 'overview', label: isIt ? 'Panoramica & Download' : 'Overview & Download', icon: ShieldCheck },
            { id: 'remote', label: isIt ? 'Controllo Remoto & 15 min' : 'Cloud Remote & 15m Help', icon: Smartphone },
            { id: 'tickets', label: isIt ? `Ticket Assistenza (${tickets.length})` : `Support Tickets (${tickets.length})`, icon: MessageSquare },
            { id: 'devices', label: isIt ? 'Dispositivi, HWID & Fatture' : 'Devices, HWID & Billing', icon: KeyRound },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = portalTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setPortalTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-kx px-3.5 py-2 text-xs font-semibold transition-colors ${
                active ? 'bg-kx-accent text-white' : 'text-kx-muted hover:bg-kx-bg hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PANORAMICA & DOWNLOAD */}
      {portalTab === 'overview' && (
        <div className="space-y-5">
          {/* REDEEM LICENSE KEY BOX */}
          <form
            onSubmit={(e) => void handleRedeemKey(e)}
            className="kx-card-glow flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-[#111318]/90 p-5"
          >
            <KeyRound className="h-4 w-4 shrink-0 text-kx-accent" />
            <input
              type="text"
              value={redeemKey}
              onChange={(e) => setRedeemKey(e.target.value.toUpperCase())}
              placeholder={isIt ? 'Riscatta chiave licenza (es. XXXX-XXXX-XXXX-XXXX)' : 'Redeem license key (XXXX-XXXX-XXXX-XXXX)'}
              className="h-9 min-w-[240px] flex-1 rounded-kx border border-kx-border bg-kx-bg px-3 font-mono text-xs uppercase text-kx-text focus:border-kx-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || redeemKey.trim().length < 16}
              className="h-9 rounded-kx bg-kx-accent px-4 text-xs font-semibold text-white hover:bg-kx-accent-hover disabled:opacity-45"
            >
              {isIt ? 'Riscatta Chiave' : 'Redeem Key'}
            </button>
            {!activeLicense && (
              <a
                href="/pricing"
                className="inline-flex h-9 items-center rounded-kx border border-kx-border-strong bg-kx-bg px-3.5 text-xs font-medium text-kx-text hover:border-kx-accent"
              >
                {isIt ? 'Acquista Piano' : 'Buy Plan'}
              </a>
            )}
          </form>

          {redeemMsg && (
            <div className="rounded-kx border border-kx-success/40 bg-kx-success-muted px-4 py-2.5 text-xs text-kx-success">
              {redeemMsg}
            </div>
          )}

          {/* MEGA GUIDA & DOCS CARD */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-kx-accent/35 bg-gradient-to-r from-kx-accent/10 via-[#111318] to-[#111318] p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-kx border border-kx-accent/40 bg-kx-accent/15 text-kx-accent">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  {isIt
                    ? 'Mega Guida & Docs Krovex (145 Schede)'
                    : 'Krovex Mega Guide & Docs (145 Pages)'}
                </h2>
                <p className="mt-0.5 text-xs text-kx-muted">
                  {isIt
                    ? 'Tutti i 100 tweak Windows spiegati, guida BIOS/UEFI (ASUS/MSI/Gigabyte/ASRock), tutorial FiveM/Valorant/CS2 e salvataggio PDF.'
                    : 'All 100 Windows tweaks explained, BIOS/UEFI guide (ASUS/MSI/Gigabyte/ASRock), FiveM/Valorant/CS2 tutorials, and PDF print.'}
                </p>
              </div>
            </div>
            <a
              href="/docs"
              className="inline-flex h-9 items-center gap-2 rounded-kx bg-kx-accent px-4 text-xs font-semibold text-white hover:bg-kx-accent-hover"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {isIt ? 'Apri Mega Guida' : 'Open Docs'}
            </a>
          </div>

          {!activeLicense ? (
            <div className="rounded-xl border border-kx-warning/40 bg-kx-warning-muted/20 p-7 text-center">
              <Lock className="mx-auto h-7 w-7 text-kx-warning" />
              <h2 className="mt-3 text-base font-bold text-white">
                {isIt ? 'Licenza richiesta per scaricare Krovex' : 'Active license required to download Krovex'}
              </h2>
              <p className="mx-auto mt-1 max-w-lg text-xs text-kx-muted">
                {isIt
                  ? 'Riscatta qui sopra la chiave ricevuta dopo l’acquisto oppure scegli un piano per sbloccare il download del .exe e l’app Desktop.'
                  : 'Redeem your key above or choose a plan to unlock the Windows .exe download and Desktop app.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-kx-success/35 bg-[#111318]/90 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-kx-muted">{isIt ? 'Licenza Attiva' : 'Active License'}</span>
                  <span className="rounded-full bg-kx-success-muted px-2.5 py-0.5 font-mono text-[10px] font-bold text-kx-success">
                    {activeLicense.status}
                  </span>
                </div>
                <p className="text-xl font-extrabold text-white">Krovex {activeLicense.plan}</p>
                <p className="font-mono text-xs text-kx-muted">
                  {activeLicense.keyMasked} · {activeLicense.devices?.length ?? 0}/{activeLicense.maxDevices} PC
                </p>
              </div>

              <div className="rounded-xl border border-kx-accent/40 bg-gradient-to-br from-[#191114] to-[#111318] p-5 space-y-3">
                <p className="text-xs font-semibold text-kx-accent">{isIt ? 'Download Riservato Clienti' : 'Customer Exclusive Download'}</p>
                <p className="font-mono text-sm font-bold text-white">Krovex-Setup-0.1.0.exe (93.49 MB)</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSecureInstallerDownload()}
                    className="kx-btn-shimmer inline-flex items-center gap-1.5 rounded-kx bg-kx-accent px-4 py-2 text-xs font-bold text-white hover:bg-kx-accent-hover"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {isIt ? 'Scarica Installer' : 'Download Installer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void openDesktopDeepLink()}
                    className="inline-flex items-center gap-1.5 rounded-kx border border-white/15 bg-kx-bg px-3.5 py-2 text-xs font-semibold text-white hover:border-kx-accent"
                  >
                    <Laptop className="h-3.5 w-3.5 text-kx-accent" />
                    {isIt ? 'Accedi 1-Click su App' : '1-Click App Login'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONTROLLO REMOTO & ASSISTENZA 15 MIN */}
      {portalTab === 'remote' && (
        !activeLicense ? (
          <div className="rounded-xl border border-kx-border bg-[#111318]/90 p-6 text-center text-xs text-kx-muted">
            {isIt ? 'Attiva una licenza per usare il Controllo Remoto e il codice assistenza 15 min.' : 'Activate a license to use Cloud Remote and 15-min support.'}
          </div>
        ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111318]/90 px-5 py-3.5">
            <span className="text-xs text-kx-muted">{isIt ? 'Connetti al tuo PC con Krovex Desktop aperto:' : 'Connect to your PC running Krovex Desktop:'}</span>
            <button
              type="button"
              onClick={() => void checkRemoteDevice()}
              className="inline-flex h-8 items-center gap-1.5 rounded-kx bg-kx-accent px-3.5 text-xs font-semibold text-white hover:bg-kx-accent-hover"
            >
              <Smartphone className="h-3.5 w-3.5" />
              {copy.account.connectPc}
            </button>
          </div>

          {remoteMsg && (
            <div className="rounded-kx border border-kx-accent/35 bg-kx-accent-muted px-4 py-2.5 text-xs text-kx-text">
              {remoteMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="kx-card-glow space-y-4 rounded-xl border border-kx-border bg-kx-surface/90 p-5 backdrop-blur-sm lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Activity className="h-4 w-4 text-kx-accent" />
                  {copy.account.remoteTitle}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                    remote?.online ? 'bg-kx-success-muted text-kx-success' : 'bg-kx-bg text-kx-muted'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${remote?.online ? 'bg-kx-success' : 'bg-kx-muted'}`} />
                  {remote?.online ? remote.device?.deviceLabel : 'OFFLINE'}
                </span>
              </div>

              {remote?.device && (
                <div className="grid grid-cols-4 gap-2.5 text-center">
                  <div className="rounded-kx border border-kx-border bg-kx-bg p-2.5">
                    <p className="text-[10px] text-kx-muted">CPU</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">{remote.device.cpuPercent}%</p>
                  </div>
                  <div className="rounded-kx border border-kx-border bg-kx-bg p-2.5">
                    <p className="text-[10px] text-kx-muted">GPU</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">{remote.device.gpuTempC}°C</p>
                  </div>
                  <div className="rounded-kx border border-kx-border bg-kx-bg p-2.5">
                    <p className="text-[10px] text-kx-muted">Ping</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-kx-accent">{remote.device.pingMs}ms</p>
                  </div>
                  <div className="rounded-kx border border-kx-border bg-kx-bg p-2.5">
                    <p className="text-[10px] text-kx-muted">FiveM Guard</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-kx-success">
                      {remote.device.fiveMReady ? 'SAFE' : 'CHECK'}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => void sendRemoteCommand('boost_on', 'Smart Boost ON')}
                  className="flex items-center justify-center gap-1.5 rounded-kx border border-kx-accent/40 bg-kx-accent-muted py-2.5 text-xs font-semibold text-kx-accent hover:bg-kx-accent hover:text-white"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Boost ON
                </button>
                <button
                  type="button"
                  onClick={() => void sendRemoteCommand('boost_off', 'Smart Boost OFF')}
                  className="flex items-center justify-center gap-1.5 rounded-kx border border-kx-border bg-kx-bg py-2.5 text-xs font-medium text-kx-text hover:border-kx-border-strong"
                >
                  Boost OFF
                </button>
                <button
                  type="button"
                  onClick={() => void sendRemoteCommand('fivem_repair', 'FiveM PC-Check Repair')}
                  className="flex items-center justify-center gap-1.5 rounded-kx border border-kx-success/35 bg-kx-success-muted py-2.5 text-xs font-medium text-kx-success"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  FiveM Repair
                </button>
                <button
                  type="button"
                  onClick={() => void sendRemoteCommand('fan_aggressive', 'Cooling Boost')}
                  className="flex items-center justify-center gap-1.5 rounded-kx border border-kx-border bg-kx-bg py-2.5 text-xs font-medium text-kx-text hover:border-kx-border-strong"
                >
                  <Fan className="h-3.5 w-3.5 text-kx-accent" />
                  Cooling Boost
                </button>
                <button
                  type="button"
                  onClick={() => void sendRemoteCommand('run_cleaner', 'Whitelisted Cleaner')}
                  className="flex items-center justify-center gap-1.5 rounded-kx border border-kx-border bg-kx-bg py-2.5 text-xs font-medium text-kx-text hover:border-kx-border-strong"
                >
                  <Trash2 className="h-3.5 w-3.5 text-kx-muted" />
                  Run Cleaner
                </button>
                <button
                  type="button"
                  onClick={() => void sendRemoteCommand('restore_defaults', 'Restore Defaults')}
                  className="flex items-center justify-center gap-1.5 rounded-kx border border-kx-border bg-kx-bg py-2.5 text-xs font-medium text-kx-muted hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore Defaults
                </button>
              </div>
            </div>

            <div className="kx-card-glow space-y-4 rounded-xl border border-kx-border bg-kx-surface/90 p-5 backdrop-blur-sm lg:col-span-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <LifeBuoy className="h-4 w-4 text-kx-accent" />
                {copy.account.supportTitle}
              </div>
              <p className="text-xs leading-relaxed text-kx-muted">{copy.account.supportDesc}</p>

              {supportCode ? (
                <div className="space-y-3 rounded-kx border border-kx-accent/40 bg-kx-bg p-4 text-center">
                  <p className="font-mono text-[10px] uppercase text-kx-muted">15-Min Support Code</p>
                  <p className="font-mono text-3xl font-bold tracking-[0.2em] text-kx-accent">{supportCode.code}</p>
                  <button
                    type="button"
                    onClick={() => void revokeSupportCode()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-kx bg-kx-danger py-2 text-xs font-semibold text-white"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {copy.account.revokeCode}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void generateSupportCode()}
                  className="w-full rounded-kx border border-kx-accent/45 bg-kx-accent-muted py-2.5 text-xs font-semibold text-kx-accent hover:bg-kx-accent hover:text-white"
                >
                  {copy.account.generateCode}
                </button>
              )}

              <div className="flex items-center gap-2 text-[11px] text-kx-success">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Whitelisted Krovex API + Audit Trail.</span>
              </div>
            </div>
          </div>
        </div>
        )
      )}

      {/* TAB 3: TICKET ASSISTENZA */}
      {portalTab === 'tickets' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleCreateTicket(e)}
            className="space-y-3.5 rounded-xl border border-white/10 bg-[#111318]/90 p-5 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <MessageSquare className="h-4 w-4 text-kx-accent" />
              {isIt ? 'Apri un Nuovo Ticket' : 'Open a New Ticket'}
            </h2>
            <select
              value={ticketCategory}
              onChange={(e) => setTicketCategory(e.target.value as SupportTicket['category'])}
              className="h-9 w-full rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
            >
              <option value="fivem">FiveM PC-Check & Anti-Cheat</option>
              <option value="performance">{isIt ? 'Prestazioni / FPS / Latenza' : 'Performance / FPS / Latency'}</option>
              <option value="install">{isIt ? 'Installazione & Setup' : 'Installation & Setup'}</option>
              <option value="license">{isIt ? 'Licenza / Chiave / HWID' : 'License / Key / HWID'}</option>
              <option value="billing">{isIt ? 'Pagamenti & Fatture' : 'Billing & Invoices'}</option>
            </select>
            <input
              type="text"
              required
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder={isIt ? 'Oggetto (es. Aiuto configurazione FiveM)' : 'Subject'}
              className="h-9 w-full rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white focus:border-kx-accent focus:outline-none"
            />
            <textarea
              rows={4}
              required
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              placeholder={isIt ? 'Descrivi il problema o la tua configurazione PC...' : 'Describe your issue or PC specs...'}
              className="w-full rounded-kx border border-kx-border bg-kx-bg p-3 text-xs text-white focus:border-kx-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="kx-btn-shimmer inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-kx bg-kx-accent text-xs font-bold text-white hover:bg-kx-accent-hover disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {isIt ? 'Invia Ticket allo Staff' : 'Submit Support Ticket'}
            </button>
            {ticketNotice && <p className="text-xs text-kx-success">{ticketNotice}</p>}
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="text-sm font-bold text-white">
              {isIt ? `I tuoi Ticket (${tickets.length})` : `Your Tickets (${tickets.length})`}
            </h2>
            {tickets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-kx-border bg-[#111318]/60 p-8 text-center text-xs text-kx-muted">
                {isIt ? 'Non hai ancora aperto nessun ticket di assistenza.' : 'You have not opened any support tickets yet.'}
              </div>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="space-y-3 rounded-xl border border-white/10 bg-[#111318]/90 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] text-kx-accent">{t.id}</span>
                      <h3 className="text-sm font-bold text-white">{t.subject}</h3>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                        t.status === 'ANSWERED'
                          ? 'bg-kx-success-muted text-kx-success'
                          : t.status === 'CLOSED'
                            ? 'bg-kx-bg text-kx-muted'
                            : 'bg-kx-warning-muted text-kx-warning'
                      }`}
                    >
                      {t.status === 'ANSWERED' ? (isIt ? 'RISPOSTO' : 'ANSWERED') : t.status === 'CLOSED' ? (isIt ? 'CHIUSO' : 'CLOSED') : isIt ? 'APERTO' : 'OPEN'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {t.replies.map((r) => (
                      <div
                        key={r.id}
                        className={`rounded-kx p-3 text-xs ${
                          r.sender === 'staff'
                            ? 'border border-kx-accent/35 bg-kx-accent-muted/40 text-white'
                            : 'border border-kx-border bg-kx-bg text-kx-text'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[10px] text-kx-muted">
                          <span className="font-semibold text-white">{r.author}</span>
                          <span>{new Date(r.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{r.message}</p>
                      </div>
                    ))}
                  </div>

                  {t.status !== 'CLOSED' && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyDrafts[t.id] ?? ''}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                        placeholder={isIt ? 'Scrivi una risposta...' : 'Write a reply...'}
                        className="h-8 flex-1 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white focus:border-kx-accent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleReplyTicket(t.id)}
                        className="rounded-kx bg-kx-accent px-3 text-xs font-semibold text-white hover:bg-kx-accent-hover"
                      >
                        {isIt ? 'Invia' : 'Send'}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DISPOSITIVI, HWID & FATTURE */}
      {portalTab === 'devices' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="kx-card-glow space-y-3 rounded-xl border border-kx-border bg-kx-surface/90 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-kx-text">
              <KeyRound className="h-4 w-4 text-kx-accent" />
              {copy.account.hwidTitle}
            </div>
            <p className="text-xs text-kx-muted">{copy.account.hwidDesc}</p>
            {activeLicense?.devices && activeLicense.devices.length > 0 && (
              <div className="space-y-1.5">
                {activeLicense.devices.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded bg-kx-bg px-3 py-2 font-mono text-[11px]">
                    <span className="text-white">{d.label}</span>
                    <span className="text-kx-muted">{new Date(d.lastSeen).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={busy || !activeLicense}
              onClick={() => void handleResetHwid()}
              className="inline-flex items-center gap-1.5 rounded-kx border border-kx-border-strong bg-kx-surface-elevated px-4 py-2 text-xs font-semibold text-kx-text hover:border-kx-accent disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.account.resetHwid}
            </button>
          </div>

          <div className="kx-card-glow space-y-3 rounded-xl border border-kx-border bg-kx-surface/90 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-kx-text">
              <Laptop className="h-4 w-4 text-kx-accent" />
              {copy.account.invoicesTitle}
            </div>
            <p className="text-xs text-kx-muted">{copy.account.invoicesDesc}</p>
            {activeLicense ? (
              <button
                type="button"
                onClick={() => void handleSecureInstallerDownload()}
                className="inline-flex items-center gap-1.5 rounded-kx border border-kx-border-strong bg-kx-bg px-3.5 py-2 text-xs font-medium text-kx-text hover:border-kx-accent"
              >
                <Download className="h-3.5 w-3.5 text-kx-accent" />
                {copy.account.downloadLatest}
              </button>
            ) : (
              <a
                href="/pricing"
                className="inline-block rounded-kx border border-kx-border-strong bg-kx-bg px-3.5 py-2 text-xs font-medium text-kx-text hover:border-kx-accent"
              >
                {isIt ? 'Acquista una Licenza' : 'Buy a License'}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
