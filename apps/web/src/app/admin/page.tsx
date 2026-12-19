'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
} from 'lucide-react';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4000';
const SESSION_KEY = 'krovex.admin.sessionToken';
const SESSION_EXP_KEY = 'krovex.admin.sessionExp';

interface Stats {
  totalLicenses: number;
  activeLicenses: number;
  revokedLicenses: number;
  totalDevices: number;
  totalOrders: number;
  revenueCents: number;
}

interface GeneratedKey {
  id: string;
  key: string;
  plan: string;
  expiresAt: string | null;
  tag?: string;
}

interface LicenseRow {
  id: string;
  keyMasked: string;
  plan: string;
  status: string;
  expiresAt: string | null;
  maxDevices: number;
  createdAt: string;
}

interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
}

interface CouponRecord {
  code: string;
  percentOff: number;
  maxUses: number;
  usesCount: number;
  creatorName: string;
  active: boolean;
  createdAt: string;
}

interface InAppBanner {
  enabled: boolean;
  level: 'info' | 'warning' | 'accent';
  title: string;
  message: string;
  latestVersion: string;
  changelog: string;
  updatedAt: string;
}

interface HwidBlacklistEntry {
  hwid: string;
  reason: string;
  createdAt: string;
}

interface InfraStatus {
  checkedAt: string;
  uptimeSeconds: number;
  memoryMb: number;
  services: Array<{ id: string; name: string; status: 'online' | 'standby' | 'offline'; detail: string }>;
}

interface AnalyticsSnapshot {
  checkedAt: string;
  webOnlineNow: number;
  desktopOnlineNow: number;
  totalEvents: number;
  downloadsCount: number;
  topTweaks: Array<{ name: string; count: number }>;
  topPresets: Array<{ name: string; count: number }>;
  topPages: Array<{ name: string; count: number }>;
  topFeatures: Array<{ name: string; count: number }>;
  topSimulator: Array<{ name: string; count: number }>;
  languages: Array<{ name: string; count: number }>;
  recentEvents: Array<{ source: 'web' | 'desktop'; category: string; name: string; at: string }>;
}

interface OrderRow {
  id: string;
  provider: string;
  providerOrderId: string;
  amountCents: number;
  currency: string;
  status: string;
  userId: string | null;
  userEmail: string | null;
  createdAt: string;
}

type AdminTab = 'overview' | 'analytics' | 'licenses' | 'orders' | 'coupons' | 'banner' | 'security';

const DEMO_STATS: Stats = {
  totalLicenses: 142,
  activeLicenses: 128,
  revokedLicenses: 6,
  totalDevices: 139,
  totalOrders: 134,
  revenueCents: 486200,
};

const DEMO_LICENSES: LicenseRow[] = [
  { id: 'lic_demo_01', keyMasked: 'KRVX-9F2A-****-8C1E', plan: 'LIFETIME', status: 'ACTIVE', expiresAt: null, maxDevices: 2, createdAt: new Date(Date.now() - 86400000 * 12).toISOString() },
  { id: 'lic_demo_02', keyMasked: 'KRVX-4B8D-****-2A7F', plan: 'YEARLY', status: 'ACTIVE', expiresAt: new Date(Date.now() + 86400000 * 320).toISOString(), maxDevices: 1, createdAt: new Date(Date.now() - 86400000 * 5).toISOString() },
  { id: 'lic_demo_03', keyMasked: 'KRVX-7C11-****-9E3B', plan: 'MONTHLY', status: 'SUSPENDED', expiresAt: new Date(Date.now() + 86400000 * 18).toISOString(), maxDevices: 1, createdAt: new Date(Date.now() - 86400000 * 2).toISOString() },
];

const DEMO_COUPONS: CouponRecord[] = [
  { code: 'BETA20', percentOff: 20, maxUses: 200, usesCount: 34, creatorName: 'Lancio Krovex', active: true, createdAt: new Date().toISOString() },
  { code: 'FIVEM15', percentOff: 15, maxUses: 100, usesCount: 19, creatorName: 'Partner Streamer RP', active: true, createdAt: new Date().toISOString() },
];

const DEMO_ORDERS: OrderRow[] = [
  { id: 'ord_demo_1', provider: 'paddle', providerOrderId: 'txn_01j8krovex001', amountCents: 6999, currency: 'EUR', status: 'paid', userId: 'usr_1', userEmail: 'pro.player@krovex.gg', createdAt: new Date(Date.now() - 3600_000 * 2).toISOString() },
  { id: 'ord_demo_2', provider: 'paddle', providerOrderId: 'txn_01j8krovex002', amountCents: 3499, currency: 'EUR', status: 'paid', userId: 'usr_2', userEmail: 'fivem.rp@demo.it', createdAt: new Date(Date.now() - 86400_000 * 1).toISOString() },
  { id: 'ord_demo_3', provider: 'paddle', providerOrderId: 'txn_01j8krovex003', amountCents: 999, currency: 'EUR', status: 'refunded', userId: 'usr_3', userEmail: 'test.refund@demo.it', createdAt: new Date(Date.now() - 86400_000 * 3).toISOString() },
];

const DEMO_INFRA: InfraStatus = {
  checkedAt: new Date().toISOString(),
  uptimeSeconds: 18420,
  memoryMb: 64,
  services: [
    { id: 'api', name: 'API Licenze & Auth', status: 'online', detail: 'Fastify v5 · Modalità Anteprima' },
    { id: 'db', name: 'Database PostgreSQL', status: 'online', detail: 'Schema Prisma pronto' },
    { id: 'route', name: 'Nodi Krovex Route', status: 'standby', detail: 'WireGuard in attesa di VPS' },
    { id: 'bot', name: 'Bot Discord', status: 'standby', detail: 'Pronto per token Discord' },
  ],
};

const DEMO_ANALYTICS: AnalyticsSnapshot = {
  checkedAt: new Date().toISOString(),
  webOnlineNow: 18,
  desktopOnlineNow: 47,
  totalEvents: 1284,
  downloadsCount: 93,
  topTweaks: [
    { name: 'MMCSS Gaming Priority', count: 84 },
    { name: 'Disable MPO (Multi-Plane Overlay)', count: 72 },
    { name: 'Network Throttling OFF', count: 69 },
    { name: 'Win32PrioritySeparation 0x26', count: 55 },
  ],
  topPresets: [
    { name: 'FiveM Safe Mode + NVIDIA', count: 61 },
    { name: 'CS2 + VALORANT Competitive', count: 44 },
    { name: 'AI Auto-Config', count: 38 },
  ],
  topPages: [
    { name: 'dashboard', count: 190 },
    { name: 'tweaks', count: 142 },
    { name: 'tuning', count: 98 },
    { name: 'cleaner', count: 87 },
  ],
  topFeatures: [
    { name: 'Smart Boost', count: 112 },
    { name: 'FiveM PC-Check Guard', count: 89 },
    { name: 'Ghost Devices Cleaner', count: 54 },
  ],
  topSimulator: [
    { name: 'autoconfig', count: 76 },
    { name: 'presets', count: 64 },
    { name: 'tweaks', count: 51 },
  ],
  languages: [
    { name: 'it', count: 74 },
    { name: 'en', count: 41 },
    { name: 'es', count: 12 },
  ],
  recentEvents: [
    { source: 'desktop', category: 'tweak', name: 'MMCSS Gaming Priority', at: new Date().toISOString() },
    { source: 'web', category: 'download', name: 'Krovex-Setup-0.1.0.exe', at: new Date(Date.now() - 40000).toISOString() },
    { source: 'desktop', category: 'preset', name: 'FiveM Safe Mode', at: new Date(Date.now() - 95000).toISOString() },
  ],
};

export default function AdminPage() {
  const [adminUsername, setAdminUsername] = useState('');
  const [adminSecret, setAdminSecret] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const demoMode = false;

  const [tab, setTab] = useState<AdminTab>('overview');
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Dati
  const [stats, setStats] = useState<Stats | null>(null);
  const [infra, setInfra] = useState<InfraStatus | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSnapshot | null>(null);
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [blacklist, setBlacklist] = useState<HwidBlacklistEntry[]>([]);
  const [banner, setBanner] = useState<InAppBanner>({
    enabled: false,
    level: 'accent',
    title: 'Krovex v0.2.0 Beta',
    message: 'Nuovo AI Auto-Config, 92 Tweak reversibili e FiveM PC-Check Guard attivi.',
    latestVersion: '0.2.0',
    changelog: '- AI Auto-Config\n- 92 Tweak Reversibili\n- Hard Gate Always-Online\n- Cloud Remote Control',
    updatedAt: new Date().toISOString(),
  });

  // Form Licenze
  const [plan, setPlan] = useState<'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'LIFETIME'>('LIFETIME');
  const [quantity, setQuantity] = useState(1);
  const [maxDevices, setMaxDevices] = useState(1);
  const [keyTag, setKeyTag] = useState('Beta Tester');
  const [generatedKeys, setGeneratedKeys] = useState<GeneratedKey[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Form Coupon
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPct, setNewCouponPct] = useState(15);
  const [newCouponMax, setNewCouponMax] = useState(100);
  const [newCouponCreator, setNewCouponCreator] = useState('');

  // Form Assistenza 15 min & Blacklist
  const [supportCodeInput, setSupportCodeInput] = useState('');
  const [supportSession, setSupportSession] = useState<{ licenseId: string; code: string } | null>(null);
  const [newHwid, setNewHwid] = useState('');
  const [newHwidReason, setNewHwidReason] = useState('Chargeback / Abuso');
  const [adminTickets, setAdminTickets] = useState<
    Array<{
      id: string;
      username: string;
      userEmail: string;
      category: string;
      subject: string;
      status: 'OPEN' | 'ANSWERED' | 'CLOSED';
      replies: Array<{ id: string; sender: string; author: string; message: string; createdAt: string }>;
    }>
  >([]);
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({});
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'paid' | 'refunded'>('all');
  const [orderSearch, setOrderSearch] = useState('');

  const isLoggedIn = Boolean(sessionToken) || demoMode;

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'content-type': 'application/json' };
    if (sessionToken) h['x-admin-session'] = sessionToken;
    else {
      if (adminSecret) h['x-admin-secret'] = adminSecret;
      if (totpCode) h['x-admin-totp'] = totpCode;
    }
    return h;
  }, [sessionToken, adminSecret, totpCode]);

  const loadAll = useCallback(async () => {
    if (demoMode) {
      setStats(DEMO_STATS);
      setInfra(DEMO_INFRA);
      setAnalytics(DEMO_ANALYTICS);
      setLicenses(DEMO_LICENSES);
      setCoupons(DEMO_COUPONS);
      setOrders(DEMO_ORDERS);
      setAudits([
        { id: '1', actor: 'admin', action: 'license.generate', target: 'LIFETIME x1', createdAt: new Date().toISOString() },
        { id: '2', actor: 'utente@demo.it', action: 'license.redeem', target: 'lic_demo_01', createdAt: new Date(Date.now() - 3600000).toISOString() },
      ]);
      return;
    }
    if (!sessionToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const headers = authHeaders();
      const [stRes, licRes, audRes, cpRes, bnRes, blRes, infRes, anRes, tkRes, ordRes] = await Promise.all([
        fetch(`${API_URL}/v1/admin/stats`, { headers }),
        fetch(`${API_URL}/v1/admin/licenses/search?q=`, { headers }),
        fetch(`${API_URL}/v1/admin/audit?limit=40`, { headers }),
        fetch(`${API_URL}/v1/admin/coupons`, { headers }),
        fetch(`${API_URL}/v1/public/banner`),
        fetch(`${API_URL}/v1/admin/hwid-blacklist`, { headers }),
        fetch(`${API_URL}/v1/admin/infra`, { headers }),
        fetch(`${API_URL}/v1/admin/analytics`, { headers }),
        fetch(`${API_URL}/v1/admin/tickets`, { headers }),
        fetch(`${API_URL}/v1/admin/orders?limit=200`, { headers }),
      ]);
      if (stRes.status === 403) {
        setSessionToken(null);
        localStorage.removeItem(SESSION_KEY);
        setErrorMsg('Sessione scaduta. Effettua nuovamente l’accesso.');
        return;
      }
      if (stRes.ok) setStats((await stRes.json()) as Stats);
      if (licRes.ok) {
        const d = (await licRes.json()) as { licenses?: LicenseRow[] };
        setLicenses(d.licenses ?? []);
      }
      if (audRes.ok) {
        const d = (await audRes.json()) as { entries?: AuditEntry[] };
        setAudits(d.entries ?? []);
      }
      if (cpRes.ok) {
        const d = (await cpRes.json()) as { coupons?: CouponRecord[] };
        setCoupons(d.coupons ?? []);
      }
      if (bnRes.ok) setBanner((await bnRes.json()) as InAppBanner);
      if (blRes.ok) {
        const d = (await blRes.json()) as { entries?: HwidBlacklistEntry[] };
        setBlacklist(d.entries ?? []);
      }
      if (infRes.ok) setInfra((await infRes.json()) as InfraStatus);
      if (anRes.ok) setAnalytics((await anRes.json()) as AnalyticsSnapshot);
      if (tkRes.ok) {
        const d = (await tkRes.json()) as { tickets?: typeof adminTickets };
        setAdminTickets(d.tickets ?? []);
      }
      if (ordRes.ok) {
        const d = (await ordRes.json()) as { orders?: OrderRow[] };
        setOrders(d.orders ?? []);
      }
    } catch {
      setErrorMsg('Impossibile contattare il server API (http://localhost:4000).');
    } finally {
      setBusy(false);
    }
  }, [authHeaders, demoMode, sessionToken]);

  useEffect(() => {
    const saved = localStorage.getItem(SESSION_KEY);
    const exp = Number(localStorage.getItem(SESSION_EXP_KEY) ?? '0');
    if (saved && exp > Date.now()) {
      setSessionToken(saved);
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn) void loadAll();
  }, [isLoggedIn, loadAll]);

  useEffect(() => {
    if (!isLoggedIn || demoMode || !sessionToken) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`${API_URL}/v1/admin/licenses/search?q=${encodeURIComponent(searchQuery)}`, {
        headers: authHeaders(),
        signal: ctrl.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((d: { licenses?: LicenseRow[] } | null) => {
          if (d?.licenses) setLicenses(d.licenses);
        })
        .catch(() => {});
    }, 300);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [authHeaders, demoMode, isLoggedIn, searchQuery, sessionToken]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_URL}/v1/admin/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          username: adminUsername.trim(),
          password: adminSecret.trim(),
          ...(totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      const data = (await res.json()) as { sessionToken?: string; expiresAt?: string; error?: string };
      if (!res.ok || !data.sessionToken) {
        setErrorMsg('Utente o password non validi.');
        return;
      }
      localStorage.setItem(SESSION_KEY, data.sessionToken);
      localStorage.setItem(SESSION_EXP_KEY, String(Date.now() + 8 * 60 * 60 * 1000));
      setSessionToken(data.sessionToken);
      setStatusMsg('Accesso amministratore effettuato (sessione valida 8 ore).');
    } catch {
      setErrorMsg('Server API non raggiungibile. Riprova tra qualche secondo (Render potrebbe star avviando l’istanza).');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (sessionToken) {
      await fetch(`${API_URL}/v1/admin/logout`, { method: 'POST', headers: authHeaders() }).catch(() => {});
    }
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_EXP_KEY);
    setSessionToken(null);
    setStatusMsg(null);
  };

  const handleGenerateKeys = async () => {
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    if (demoMode) {
      const fake: GeneratedKey[] = Array.from({ length: quantity }).map((_, i) => ({
        id: `demo_${Date.now()}_${i}`,
        key: `KRVX-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        plan,
        expiresAt: null,
        tag: keyTag,
      }));
      setGeneratedKeys(fake);
      setStatusMsg(`Generate ${fake.length} chiavi demo (${plan}).`);
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/v1/admin/licenses/generate`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ plan, quantity, maxDevices, tag: keyTag }),
      });
      const data = (await res.json()) as { keys?: GeneratedKey[]; error?: string };
      if (!res.ok || !data.keys) {
        setErrorMsg(data.error ?? 'Errore durante la generazione delle chiavi.');
      } else {
        setGeneratedKeys(data.keys);
        setStatusMsg(`Generate ${data.keys.length} chiavi ${plan} pronte per i clienti.`);
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const exportKeysCsv = () => {
    if (generatedKeys.length === 0) return;
    const csv = ['Chiave,Piano,Tag', ...generatedKeys.map((k) => `${k.key},${k.plan},${k.tag ?? ''}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krovex-chiavi-${plan.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const licenseAction = async (id: string, action: 'suspend' | 'reactivate' | 'revoke' | 'extend' | 'reset-hwid') => {
    if (demoMode) {
      setStatusMsg(`Azione demo eseguita: ${action} su ${id}`);
      return;
    }
    const endpoint =
      action === 'extend'
        ? `/v1/admin/licenses/${id}/extend`
        : action === 'reset-hwid'
          ? `/v1/admin/licenses/${id}/reset-hwid`
          : `/v1/admin/licenses/${id}/${action}`;
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(action === 'extend' ? { days: 30 } : {}),
    });
    if (res.ok) {
      setStatusMsg(`Operazione completata (${action}).`);
      await loadAll();
    } else {
      setErrorMsg(`Errore durante l’operazione ${action}.`);
    }
  };

  const createCoupon = async () => {
    if (!newCouponCode.trim()) return;
    if (demoMode) {
      setCoupons((prev) => [
        {
          code: newCouponCode.trim().toUpperCase(),
          percentOff: newCouponPct,
          maxUses: newCouponMax,
          usesCount: 0,
          creatorName: newCouponCreator || 'Partner',
          active: true,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setNewCouponCode('');
      return;
    }
    const res = await fetch(`${API_URL}/v1/admin/coupons`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        code: newCouponCode.trim().toUpperCase(),
        percentOff: newCouponPct,
        maxUses: newCouponMax,
        creatorName: newCouponCreator.trim() || 'Partner Krovex',
      }),
    });
    if (res.ok) {
      setNewCouponCode('');
      setStatusMsg('Coupon creato con successo.');
      await loadAll();
    }
  };

  const deleteCoupon = async (code: string) => {
    if (demoMode) {
      setCoupons((prev) => prev.filter((c) => c.code !== code));
      return;
    }
    await fetch(`${API_URL}/v1/admin/coupons/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await loadAll();
  };

  const saveBanner = async () => {
    if (demoMode) {
      setStatusMsg('Banner e versione aggiornati (modalità anteprima).');
      return;
    }
    const res = await fetch(`${API_URL}/v1/admin/banner`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(banner),
    });
    if (res.ok) setStatusMsg('Banner in-app e changelog pubblicati live.');
  };

  const connectSupportCode = async () => {
    if (!supportCodeInput.trim()) return;
    if (demoMode) {
      setSupportSession({ code: supportCodeInput.trim(), licenseId: 'lic_demo_01' });
      setStatusMsg('Connesso alla sessione assistenza 15 min (Anteprima).');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/v1/admin/support/connect`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ code: supportCodeInput.trim() }),
      });
      const data = (await res.json()) as {
        session?: { code: string; licenseId: string; expiresAt: string };
        error?: string;
      };
      if (res.ok && data.session?.licenseId) {
        setSupportSession({ code: data.session.code, licenseId: data.session.licenseId });
        setStatusMsg(`Connesso al PC del cliente (Licenza ${data.session.licenseId}).`);
      } else {
        setErrorMsg(data.error ?? 'Codice assistenza non valido o scaduto.');
      }
    } catch {
      setErrorMsg('Errore di rete durante la connessione al codice assistenza.');
    }
  };

  const sendSupportCmd = async (action: string, label: string) => {
    if (!supportSession) return;
    if (demoMode) {
      setStatusMsg(`Comando assistenza inviato: ${label}`);
      return;
    }
    const res = await fetch(`${API_URL}/v1/admin/support/command`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ code: supportSession.code, action }),
    });
    if (res.ok) setStatusMsg(`Comando inviato al PC del cliente: ${label}`);
  };

  const replyAdminTicket = async (ticketId: string, status: 'ANSWERED' | 'CLOSED') => {
    const msg = (ticketReplyDrafts[ticketId] ?? '').trim() || (status === 'CLOSED' ? 'Ticket chiuso dallo staff.' : '');
    if (!msg) return;
    if (demoMode) {
      setStatusMsg(`Risposta inviata al ticket ${ticketId}.`);
      return;
    }
    const res = await fetch(`${API_URL}/v1/admin/tickets/${encodeURIComponent(ticketId)}/reply`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ message: msg, status }),
    });
    if (res.ok) {
      setTicketReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
      setStatusMsg(`Risposta salvata su ${ticketId} (${status}).`);
      await loadAll();
    }
  };

  const addBlacklist = async () => {
    if (!newHwid.trim()) return;
    if (demoMode) {
      setBlacklist((prev) => [{ hwid: newHwid.trim(), reason: newHwidReason, createdAt: new Date().toISOString() }, ...prev]);
      setNewHwid('');
      return;
    }
    const res = await fetch(`${API_URL}/v1/admin/hwid-blacklist`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ hwid: newHwid.trim(), reason: newHwidReason }),
    });
    if (res.ok) {
      setNewHwid('');
      setStatusMsg('HWID inserito in blacklist.');
      await loadAll();
    }
  };

  const revenueSeries = useMemo(() => {
    const count = rangeDays === 7 ? 7 : rangeDays === 30 ? 12 : 16;
    const base = Math.max(40, Math.round(((stats?.revenueCents ?? 240000) / 100) / count));
    return Array.from({ length: count }).map((_, i) => ({
      label: `G${i + 1}`,
      eur: Math.round(base * (0.65 + ((i * 19) % 7) * 0.12)),
    }));
  }, [rangeDays, stats]);

  // SCHERMATA LOGIN ADMIN RISERVATA (IN ITALIANO)
  if (!isLoggedIn) {
    return (
      <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-6 py-16">
        <div className="w-full rounded-2xl border border-kx-border-strong bg-kx-surface/95 p-7 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-kx bg-kx-accent-muted text-kx-accent">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Area Amministrazione</h1>
              <p className="text-xs text-kx-muted">Accesso riservato allo staff Krovex</p>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-kx border border-kx-danger/40 bg-kx-danger-muted px-3.5 py-2.5 text-xs text-kx-danger">
              {errorMsg}
            </div>
          )}

          <form onSubmit={(e) => void handleLogin(e)} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-kx-muted">Utente Admin</label>
              <input
                type="text"
                required
                autoComplete="username"
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="Inserisci il tuo utente"
                className="h-10 w-full rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white focus:border-kx-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-kx-muted">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={adminSecret}
                onChange={(e) => setAdminSecret(e.target.value)}
                placeholder="Inserisci la tua password admin"
                className="h-10 w-full rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white focus:border-kx-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-kx-muted">
                Codice 2FA <span className="text-[10px] text-kx-muted/70">(opzionale)</span>
              </label>
              <input
                type="text"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="h-10 w-full rounded-kx border border-kx-border bg-kx-bg px-3 font-mono text-sm tracking-[0.3em] text-white focus:border-kx-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="kx-btn-shimmer h-10 w-full rounded-kx bg-kx-accent text-xs font-semibold text-white hover:bg-kx-accent-hover disabled:opacity-50"
            >
              {busy ? 'Verifica in corso...' : 'Accedi al Pannello'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const TABS: Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Panoramica', icon: BarChart3 },
    { id: 'analytics', label: 'Utenti Online & Uso', icon: Activity },
    { id: 'licenses', label: 'Licenze & Chiavi', icon: KeyRound },
    { id: 'orders', label: 'Ordini & Pagamenti', icon: Download },
    { id: 'coupons', label: 'Coupon & Partner', icon: Tag },
    { id: 'banner', label: 'Release & Banner App', icon: Megaphone },
    { id: 'security', label: 'Assistenza & Sicurezza', icon: ShieldAlert },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      {/* Header Pannello */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">Pannello Amministrazione Krovex</h1>
            {demoMode && (
              <span className="rounded-full border border-kx-warning/40 bg-kx-warning-muted px-2.5 py-0.5 font-mono text-[10px] font-semibold text-kx-warning">
                ANTEPRIMA LOCALE
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-kx-muted">
            Gestione completa di licenze, vendite, utenti online, coupon, aggiornamenti e assistenza remota.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex h-9 items-center gap-1.5 rounded-kx border border-kx-border-strong bg-kx-surface px-3 text-xs font-medium text-white hover:border-kx-accent"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            Aggiorna
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex h-9 items-center gap-1.5 rounded-kx border border-kx-danger/40 bg-kx-danger-muted px-3 text-xs font-semibold text-kx-danger"
          >
            <LogOut className="h-3.5 w-3.5" />
            Esci
          </button>
        </div>
      </div>

      {/* Barra Tab in Italiano */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-kx-border bg-kx-surface/90 p-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-kx px-3.5 py-2 text-xs font-medium transition-colors ${
                active ? 'bg-kx-accent text-white' : 'text-kx-muted hover:bg-kx-bg hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div className="rounded-kx border border-kx-success/40 bg-kx-success-muted px-4 py-2.5 text-xs text-kx-success">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-kx border border-kx-danger/40 bg-kx-danger-muted px-4 py-2.5 text-xs text-kx-danger">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: PANORAMICA */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Licenze Totali', value: stats?.totalLicenses ?? 0 },
              { label: 'Licenze Attive', value: stats?.activeLicenses ?? 0, accent: 'text-kx-success' },
              { label: 'Revocate', value: stats?.revokedLicenses ?? 0, accent: 'text-kx-danger' },
              { label: 'PC Collegati', value: stats?.totalDevices ?? 0 },
              { label: 'Ordini', value: stats?.totalOrders ?? 0 },
              { label: 'Incasso Totale', value: `€${((stats?.revenueCents ?? 0) / 100).toFixed(2)}`, accent: 'text-kx-accent' },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-kx-border bg-kx-surface/90 p-4">
                <p className="text-[11px] text-kx-muted">{k.label}</p>
                <p className={`mt-1 font-mono text-xl font-bold ${k.accent ?? 'text-white'}`}>{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Grafico Entrate */}
            <div className="rounded-xl border border-kx-border bg-kx-surface/90 p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Andamento Entrate (€)</h2>
                <div className="flex gap-1">
                  {([7, 30, 90] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setRangeDays(d)}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                        rangeDays === d ? 'bg-kx-accent text-white' : 'bg-kx-bg text-kx-muted hover:text-white'
                      }`}
                    >
                      {d}g
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex h-40 items-end gap-2 pt-4">
                {revenueSeries.map((pt) => {
                  const maxVal = Math.max(...revenueSeries.map((x) => x.eur), 1);
                  const pct = Math.max(12, Math.round((pt.eur / maxVal) * 100));
                  return (
                    <div key={pt.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <div
                        title={`€${pt.eur}`}
                        className="w-full rounded-t bg-gradient-to-t from-kx-accent/70 to-kx-accent transition-all"
                        style={{ height: `${pct}%` }}
                      />
                      <span className="font-mono text-[9px] text-kx-muted">{pt.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Stato Server Live */}
            <div className="rounded-xl border border-kx-border bg-kx-surface/90 p-5 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Server className="h-4 w-4 text-kx-accent" />
                  Stato Infrastruttura Live
                </h2>
                <span className="font-mono text-[10px] text-kx-muted">{infra?.memoryMb ?? 0} MB RAM</span>
              </div>
              <div className="space-y-2.5">
                {(infra?.services ?? DEMO_INFRA.services).map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-kx border border-kx-border bg-kx-bg px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-medium text-white">{s.name}</p>
                      <p className="text-[10px] text-kx-muted">{s.detail}</p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        s.status === 'online'
                          ? 'bg-kx-success-muted text-kx-success'
                          : s.status === 'standby'
                            ? 'bg-kx-warning-muted text-kx-warning'
                            : 'bg-kx-danger-muted text-kx-danger'
                      }`}
                    >
                      {s.status === 'online' ? 'ATTIVO' : s.status === 'standby' ? 'STANDBY' : 'OFFLINE'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UTENTI ONLINE & UTILIZZO */}
      {tab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-kx-success/35 bg-kx-surface/90 p-4">
              <p className="text-xs text-kx-muted">Online sul Sito Ora</p>
              <p className="mt-1 font-mono text-2xl font-bold text-kx-success">{analytics?.webOnlineNow ?? 0}</p>
            </div>
            <div className="rounded-xl border border-kx-accent/35 bg-kx-surface/90 p-4">
              <p className="text-xs text-kx-muted">App Desktop Attive Ora</p>
              <p className="mt-1 font-mono text-2xl font-bold text-kx-accent">{analytics?.desktopOnlineNow ?? 0}</p>
            </div>
            <div className="rounded-xl border border-kx-border bg-kx-surface/90 p-4">
              <p className="text-xs text-kx-muted">Download Installer</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white">{analytics?.downloadsCount ?? 0}</p>
            </div>
            <div className="rounded-xl border border-kx-border bg-kx-surface/90 p-4">
              <p className="text-xs text-kx-muted">Azioni Tracciate</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white">{analytics?.totalEvents ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { title: 'Tweak più cliccati', list: analytics?.topTweaks ?? [] },
              { title: 'Preset più scelti', list: analytics?.topPresets ?? [] },
              { title: 'Pagine & Funzioni più usate', list: analytics?.topPages ?? [] },
            ].map((box) => (
              <div key={box.title} className="rounded-xl border border-kx-border bg-kx-surface/90 p-5">
                <h3 className="text-sm font-semibold text-white">{box.title}</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {box.list.length === 0 ? (
                    <p className="text-kx-muted">Nessun dato ancora registrato.</p>
                  ) : (
                    box.list.map((item) => (
                      <div key={item.name} className="flex items-center justify-between rounded bg-kx-bg px-3 py-2">
                        <span className="truncate text-kx-text">{item.name}</span>
                        <span className="font-mono font-semibold text-kx-accent">{item.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LICENZE & CHIAVI */}
      {tab === 'licenses' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-kx-border-strong bg-kx-surface/90 p-5">
            <h2 className="text-sm font-semibold text-white">Genera Nuove Chiavi Licenza (Monouso HMAC-SHA256)</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as typeof plan)}
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
              >
                <option value="MONTHLY">Mensile</option>
                <option value="QUARTERLY">Trimestrale</option>
                <option value="YEARLY">Annuale</option>
                <option value="LIFETIME">Lifetime</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                placeholder="Quantità"
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                max={10}
                value={maxDevices}
                onChange={(e) => setMaxDevices(Number(e.target.value))}
                placeholder="Max PC"
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
              />
              <input
                type="text"
                value={keyTag}
                onChange={(e) => setKeyTag(e.target.value)}
                placeholder="Tag (es. Giveaway)"
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGenerateKeys()}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-kx bg-kx-accent px-4 text-xs font-semibold text-white hover:bg-kx-accent-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Genera Chiavi
              </button>
            </div>

            {generatedKeys.length > 0 && (
              <div className="mt-4 rounded-kx border border-kx-success/35 bg-kx-bg p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-kx-success">Chiavi appena generate (salvale ora, non sono decrittabili dal DB)</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(generatedKeys.map((k) => k.key).join('\n'))}
                      className="inline-flex items-center gap-1 rounded border border-kx-border px-2.5 py-1 text-[11px] text-white"
                    >
                      <Copy className="h-3 w-3" />
                      Copia Tutte
                    </button>
                    <button
                      type="button"
                      onClick={exportKeysCsv}
                      className="inline-flex items-center gap-1 rounded bg-kx-surface px-2.5 py-1 text-[11px] text-white"
                    >
                      <Download className="h-3 w-3" />
                      Esporta CSV
                    </button>
                  </div>
                </div>
                <div className="space-y-1 font-mono text-xs text-white">
                  {generatedKeys.map((k) => (
                    <div key={k.id} className="flex justify-between rounded bg-kx-surface px-3 py-1.5">
                      <span>{k.key}</span>
                      <span className="text-kx-muted">{k.plan}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Elenco Licenze */}
          <div className="rounded-xl border border-kx-border bg-kx-surface/90 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">Elenco Licenze ({licenses.length})</h2>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kx-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca per ID o chiave..."
                  className="h-8 rounded-kx border border-kx-border bg-kx-bg pl-8 pr-3 text-xs text-white focus:border-kx-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-kx-border text-[11px] text-kx-muted">
                  <tr>
                    <th className="py-2 pr-3">Chiave</th>
                    <th className="py-2 pr-3">Piano</th>
                    <th className="py-2 pr-3">Stato</th>
                    <th className="py-2 text-right">Azioni Rapide</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kx-border/60">
                  {licenses.map((lic) => (
                    <tr key={lic.id}>
                      <td className="py-2.5 pr-3 font-mono text-white">{lic.keyMasked}</td>
                      <td className="py-2.5 pr-3 text-kx-muted">{lic.plan}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            lic.status === 'ACTIVE'
                              ? 'bg-kx-success-muted text-kx-success'
                              : lic.status === 'SUSPENDED'
                                ? 'bg-kx-warning-muted text-kx-warning'
                                : 'bg-kx-danger-muted text-kx-danger'
                          }`}
                        >
                          {lic.status === 'ACTIVE' ? 'ATTIVA' : lic.status === 'SUSPENDED' ? 'SOSPESA' : 'REVOCATA'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          {lic.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              onClick={() => void licenseAction(lic.id, 'suspend')}
                              className="inline-flex items-center gap-1 rounded border border-kx-warning/40 px-2 py-1 text-[11px] text-kx-warning"
                            >
                              <PauseCircle className="h-3 w-3" />
                              Sospendi
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void licenseAction(lic.id, 'reactivate')}
                              className="inline-flex items-center gap-1 rounded border border-kx-success/40 px-2 py-1 text-[11px] text-kx-success"
                            >
                              <PlayCircle className="h-3 w-3" />
                              Riattiva
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void licenseAction(lic.id, 'reset-hwid')}
                            className="inline-flex items-center gap-1 rounded border border-kx-border px-2 py-1 text-[11px] text-kx-text"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reset HWID
                          </button>
                          <button
                            type="button"
                            onClick={() => void licenseAction(lic.id, 'revoke')}
                            className="inline-flex items-center gap-1 rounded border border-kx-danger/40 px-2 py-1 text-[11px] text-kx-danger"
                          >
                            <Ban className="h-3 w-3" />
                            Revoca
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: COUPON & PARTNER */}
      {tab === 'coupons' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-kx-border bg-kx-surface/90 p-5">
            <h2 className="text-sm font-semibold text-white">Crea Codice Sconto / Creator</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <input
                type="text"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                placeholder="Codice (es. FIVEM20)"
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 font-mono text-xs uppercase text-white"
              />
              <input
                type="number"
                min={1}
                max={90}
                value={newCouponPct}
                onChange={(e) => setNewCouponPct(Number(e.target.value))}
                placeholder="% Sconto"
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                value={newCouponMax}
                onChange={(e) => setNewCouponMax(Number(e.target.value))}
                placeholder="Max utilizzi"
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
              />
              <input
                type="text"
                value={newCouponCreator}
                onChange={(e) => setNewCouponCreator(e.target.value)}
                placeholder="Nome Streamer / Partner"
                className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void createCoupon()}
                className="h-9 rounded-kx bg-kx-accent text-xs font-semibold text-white hover:bg-kx-accent-hover"
              >
                Crea Coupon
              </button>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
            <h3 className="text-sm font-semibold text-white">Coupon Attivi</h3>
            {coupons.map((c) => (
              <div key={c.code} className="flex items-center justify-between rounded-kx border border-kx-border bg-kx-bg px-4 py-3 text-xs">
                <div>
                  <span className="font-mono font-bold text-kx-accent">{c.code}</span>
                  <span className="ml-2 text-white">-{c.percentOff}%</span>
                  <span className="ml-2 text-kx-muted">· {c.creatorName}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-kx-muted">
                    {c.usesCount}/{c.maxUses} usati
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteCoupon(c.code)}
                    className="text-kx-danger hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: RELEASE & BANNER IN-APP */}
      {tab === 'banner' && (
        <div className="space-y-4 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Release Manager & Avviso Live dentro Krovex Desktop</h2>
            <label className="flex items-center gap-2 text-xs text-white">
              <input
                type="checkbox"
                checked={banner.enabled}
                onChange={(e) => setBanner({ ...banner, enabled: e.target.checked })}
                className="accent-kx-accent"
              />
              Mostra banner nell’app
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={banner.latestVersion}
              onChange={(e) => setBanner({ ...banner, latestVersion: e.target.value })}
              placeholder="Ultima versione (es. 0.2.0)"
              className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 font-mono text-xs text-white"
            />
            <input
              type="text"
              value={banner.title}
              onChange={(e) => setBanner({ ...banner, title: e.target.value })}
              placeholder="Titolo avviso"
              className="h-9 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white sm:col-span-2"
            />
          </div>
          <input
            type="text"
            value={banner.message}
            onChange={(e) => setBanner({ ...banner, message: e.target.value })}
            placeholder="Messaggio avviso live dentro l'app Desktop..."
            className="h-9 w-full rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-white"
          />
          <textarea
            rows={4}
            value={banner.changelog}
            onChange={(e) => setBanner({ ...banner, changelog: e.target.value })}
            placeholder="Note di rilascio (Changelog)..."
            className="w-full rounded-kx border border-kx-border bg-kx-bg p-3 font-mono text-xs text-white"
          />
          <button
            type="button"
            onClick={() => void saveBanner()}
            className="rounded-kx bg-kx-accent px-5 py-2.5 text-xs font-semibold text-white hover:bg-kx-accent-hover"
          >
            Pubblica Release & Banner
          </button>
        </div>
      )}

      {/* TAB 6: ASSISTENZA REMOTA 15 MIN, BLACKLIST & AUDIT */}
      {tab === 'security' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Assistenza 15 min */}
          <div className="space-y-3 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <LifeBuoy className="h-4 w-4 text-kx-accent" />
              Assistenza Remota Opt-In (Codice 15 min)
            </h2>
            <p className="text-xs text-kx-muted">
              Inserisci il codice a 6 cifre generato dal cliente su /account per aiutarlo senza AnyDesk.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={supportCodeInput}
                onChange={(e) => setSupportCodeInput(e.target.value)}
                placeholder="Codice cliente (es. 482-917)"
                className="h-9 flex-1 rounded-kx border border-kx-border bg-kx-bg px-3 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void connectSupportCode()}
                className="h-9 rounded-kx bg-kx-accent px-4 text-xs font-semibold text-white"
              >
                Connetti
              </button>
            </div>

            {supportSession && (
              <div className="space-y-2 rounded-kx border border-kx-success/40 bg-kx-bg p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-kx-success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connesso a {supportSession.licenseId}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void sendSupportCmd('fivem_repair', 'Ripara Servizi FiveM')}
                    className="rounded border border-kx-success/40 bg-kx-success-muted py-1.5 text-[11px] font-medium text-kx-success"
                  >
                    <ShieldCheck className="mr-1 inline h-3 w-3" />
                    Ripara FiveM
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendSupportCmd('run_cleaner', 'Pulizia Cache')}
                    className="rounded border border-kx-border bg-kx-surface py-1.5 text-[11px] text-white"
                  >
                    Avvia Cleaner
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendSupportCmd('boost_on', 'Smart Boost ON')}
                    className="rounded border border-kx-border bg-kx-surface py-1.5 text-[11px] text-white"
                  >
                    Attiva Boost
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendSupportCmd('restore_defaults', 'Ripristina Tutto')}
                    className="rounded border border-kx-border bg-kx-surface py-1.5 text-[11px] text-kx-muted"
                  >
                    Ripristina Default
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Blacklist HWID */}
          <div className="space-y-3 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Ban className="h-4 w-4 text-kx-danger" />
              Blacklist HWID (Anti-Abuso / Chargeback)
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newHwid}
                onChange={(e) => setNewHwid(e.target.value)}
                placeholder="Hash HWID da bloccare"
                className="h-9 flex-1 rounded-kx border border-kx-border bg-kx-bg px-3 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void addBlacklist()}
                className="h-9 rounded-kx bg-kx-danger px-4 text-xs font-semibold text-white"
              >
                Blocca
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              {blacklist.length === 0 ? (
                <p className="text-kx-muted">Nessun dispositivo in blacklist.</p>
              ) : (
                blacklist.map((b) => (
                  <div key={b.hwid} className="flex justify-between rounded bg-kx-bg px-3 py-2 font-mono">
                    <span className="truncate text-kx-danger">{b.hwid}</span>
                    <span className="text-kx-muted">{b.reason}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Ticket Assistenza Clienti */}
          <div className="space-y-3 rounded-xl border border-kx-border bg-kx-surface/90 p-5 lg:col-span-2">
            <h2 className="text-sm font-semibold text-white">
              Ticket Assistenza Clienti ({adminTickets.length})
            </h2>
            {adminTickets.length === 0 ? (
              <p className="text-xs text-kx-muted">Nessun ticket aperto dai clienti al momento.</p>
            ) : (
              <div className="space-y-3">
                {adminTickets.map((t) => (
                  <div key={t.id} className="space-y-2 rounded-kx border border-kx-border bg-kx-bg p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] text-kx-accent">{t.id}</span>
                        <span className="ml-2 font-semibold text-white">{t.subject}</span>
                        <span className="ml-2 text-kx-muted">· {t.username} ({t.userEmail})</span>
                      </div>
                      <span className="rounded bg-kx-surface px-2 py-0.5 font-mono text-[10px] text-kx-success">
                        {t.status}
                      </span>
                    </div>
                    {t.replies.map((r) => (
                      <div key={r.id} className="rounded bg-kx-surface px-3 py-2 text-[11px]">
                        <strong className="text-white">{r.author}:</strong>{' '}
                        <span className="text-kx-muted">{r.message}</span>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={ticketReplyDrafts[t.id] ?? ''}
                        onChange={(e) => setTicketReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                        placeholder="Rispondi al cliente come Staff Krovex..."
                        className="h-8 flex-1 rounded-kx border border-kx-border bg-kx-surface px-3 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => void replyAdminTicket(t.id, 'ANSWERED')}
                        className="rounded-kx bg-kx-accent px-3 text-xs font-semibold text-white"
                      >
                        Rispondi
                      </button>
                      <button
                        type="button"
                        onClick={() => void replyAdminTicket(t.id, 'CLOSED')}
                        className="rounded-kx border border-kx-border px-3 text-xs text-kx-muted hover:text-white"
                      >
                        Chiudi
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Registro Audit */}
          <div className="space-y-2 rounded-xl border border-kx-border bg-kx-surface/90 p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <ScrollText className="h-4 w-4 text-kx-accent" />
              Registro Audit Sicurezza
            </h2>
            <div className="max-h-56 space-y-1 overflow-y-auto font-mono text-[11px]">
              {audits.map((a) => (
                <div key={a.id} className="flex flex-wrap justify-between gap-2 rounded bg-kx-bg px-3 py-1.5">
                  <span className="text-kx-accent">{a.action}</span>
                  <span className="text-white">{a.actor} → {a.target}</span>
                  <span className="text-kx-muted">{new Date(a.createdAt).toLocaleString('it-IT')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ORDINI & PAGAMENTI (Paddle / Export CSV) */}
      {tab === 'orders' && (
        <div className="space-y-4 rounded-xl border border-kx-border bg-kx-surface/90 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Storico Ordini &amp; Pagamenti</h2>
              <p className="text-[11px] text-kx-muted">
                Transazioni Paddle/Webhook salvate nel database con filtri rapidi ed esportazione CSV.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const header = 'id,provider,providerOrderId,email,amount,currency,status,createdAt';
                const rows = orders.map(
                  (o) =>
                    `${o.id},${o.provider},${o.providerOrderId},${o.userEmail ?? ''},${(o.amountCents / 100).toFixed(2)},${o.currency},${o.status},${o.createdAt}`
                );
                const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `krovex-orders-${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-kx bg-kx-accent px-3 text-xs font-semibold text-white hover:bg-kx-accent-hover"
            >
              <Download className="h-3.5 w-3.5" />
              Esporta CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-kx-muted" />
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Cerca per email o ID transazione..."
                className="h-8 w-full rounded-kx border border-kx-border bg-kx-bg pl-8 pr-3 text-xs text-white focus:border-kx-accent focus:outline-none"
              />
            </div>
            {(['all', 'paid', 'refunded'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setOrderStatusFilter(st)}
                className={`h-8 rounded-kx border px-3 text-xs font-medium capitalize ${
                  orderStatusFilter === st
                    ? 'border-kx-accent bg-kx-accent text-white'
                    : 'border-kx-border bg-kx-bg text-kx-muted hover:text-white'
                }`}
              >
                {st === 'all' ? 'Tutti' : st === 'paid' ? 'Pagati' : 'Rimborsati'}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-kx-border font-mono text-[10px] uppercase text-kx-muted">
                  <th className="py-2 pr-3">ID Transazione</th>
                  <th className="py-2 pr-3">Cliente</th>
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pr-3">Importo</th>
                  <th className="py-2 pr-3">Stato</th>
                  <th className="py-2">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kx-border/60">
                {orders
                  .filter((o) => {
                    if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
                    const q = orderSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      o.providerOrderId.toLowerCase().includes(q) ||
                      (o.userEmail ?? '').toLowerCase().includes(q)
                    );
                  })
                  .map((o) => (
                    <tr key={o.id} className="hover:bg-kx-bg/60">
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-white">{o.providerOrderId}</td>
                      <td className="py-2.5 pr-3 text-kx-muted">{o.userEmail ?? '—'}</td>
                      <td className="py-2.5 pr-3 uppercase text-[10px] font-mono text-kx-muted">{o.provider}</td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-white">
                        {(o.amountCents / 100).toFixed(2)} {o.currency}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                            o.status === 'paid'
                              ? 'bg-kx-success-muted text-kx-success'
                              : 'bg-kx-danger-muted text-kx-danger'
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-kx-muted">
                        {new Date(o.createdAt).toLocaleString('it-IT')}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {orders.length === 0 && (
              <p className="py-6 text-center text-xs text-kx-muted">Nessun ordine registrato al momento.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
