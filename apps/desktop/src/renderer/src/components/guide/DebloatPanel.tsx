import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  PackageX,
  RefreshCw,
  RotateCcw,
  ServerCog,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, toast } from '@/components/ui';
import { cn } from '@/lib/cn';

interface DebloatAppItem {
  id: string;
  name: string;
  recommendation: 'Rimuovi' | 'Facoltativo';
  installed: boolean;
}

interface DebloatServiceItem {
  id: string;
  name: string;
  advice: string;
  serviceNames: string[];
  state: 'disabled' | 'active' | 'missing';
  startType: string;
}

interface InstallableItem {
  id: string;
  name: string;
  category: 'driver' | 'browser' | 'gaming' | 'utility';
  description: string;
  method: 'winget' | 'url';
  wingetId?: string;
  officialUrl?: string;
}

const INSTALL_CATEGORY_LABELS: Record<'all' | InstallableItem['category'], string> = {
  all: 'Tutti',
  driver: 'Driver Ufficiali',
  browser: 'Browser & Chat',
  gaming: 'Gaming',
  utility: 'Utility & Runtime',
};

export function DebloatPanel() {
  const [apps, setApps] = useState<DebloatAppItem[]>([]);
  const [services, setServices] = useState<DebloatServiceItem[]>([]);
  const [installables, setInstallables] = useState<InstallableItem[]>([]);
  const [installCat, setInstallCat] = useState<'all' | InstallableItem['category']>('all');
  const [selectedInstallIds, setSelectedInstallIds] = useState<string[]>([
    'brave',
    'discord',
    'vcredist',
  ]);
  const [installedNow, setInstalledNow] = useState<Record<string, boolean>>({});
  const [taskbar, setTaskbar] = useState<{
    style: 'default' | 'transparent' | 'glass' | 'opaque_dark';
    alignment: 'center' | 'left';
    cleanBar: boolean;
    autoHide: boolean;
    openShellInstalled: boolean;
  }>({
    style: 'default',
    alignment: 'center',
    cleanBar: false,
    autoHide: false,
    openShellInstalled: false,
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const scan = async () => {
    setLoading(true);
    try {
      const [res, catalog, tb] = await Promise.all([
        window.krovex.debloat.scan(),
        window.krovex.debloat.listInstallables(),
        window.krovex.debloat.getTaskbarSettings(),
      ]);
      setApps(res.apps);
      setServices(res.services);
      setInstallables(catalog);
      setTaskbar(tb);
      if (res.error) {
        toast(res.error, 'warning');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Errore scansione Debloat', 'danger');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyTaskbar = async (
    next: {
      style: 'default' | 'transparent' | 'glass' | 'opaque_dark';
      alignment: 'center' | 'left';
      cleanBar: boolean;
      autoHide: boolean;
    },
    label?: string
  ) => {
    setBusyId('__taskbar__');
    setTaskbar((prev) => ({ ...prev, ...next }));
    try {
      const res = await window.krovex.debloat.applyTaskbarSettings(next);
      if (res.ok) {
        toast(label ?? res.message ?? 'Barra delle applicazioni aggiornata!', 'success');
      } else {
        toast(res.error ?? 'Impossibile aggiornare la barra.', 'danger');
      }
      const refreshed = await window.krovex.debloat.getTaskbarSettings();
      setTaskbar(refreshed);
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    void scan();
  }, []);

  const handleRemoveApp = async (app: DebloatAppItem) => {
    setBusyId(`app:${app.id}`);
    try {
      const res = await window.krovex.debloat.removeApp(app.id);
      if (res.ok) {
        toast(`${app.name} rimosso con successo!`, 'success');
        setApps((prev) => prev.map((a) => (a.id === app.id ? { ...a, installed: false } : a)));
      } else {
        toast(res.error ?? `Impossibile rimuovere ${app.name}`, 'danger');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveRecommendedApps = async () => {
    const targets = apps.filter((a) => a.installed && a.recommendation === 'Rimuovi');
    if (targets.length === 0) {
      toast('Tutte le app consigliate risultano già rimosse.', 'info');
      return;
    }
    setBusyId('__bulk_apps__');
    try {
      let removed = 0;
      for (const app of targets) {
        const res = await window.krovex.debloat.removeApp(app.id);
        if (res.ok) removed += 1;
      }
      toast(`Rimosse ${removed}/${targets.length} app Windows superflue.`, 'success');
      await scan();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleService = async (svc: DebloatServiceItem, disable: boolean) => {
    setBusyId(`svc:${svc.id}`);
    try {
      const res = await window.krovex.debloat.setService(svc.id, disable);
      if (res.ok) {
        toast(
          disable
            ? `${svc.name} disabilitato!`
            : `${svc.name} ripristinato su Manuale.`,
          'success'
        );
        setServices((prev) =>
          prev.map((s) =>
            s.id === svc.id
              ? {
                  ...s,
                  state: disable ? 'disabled' : 'active',
                  startType: disable ? 'Disabled' : 'Manual',
                }
              : s
          )
        );
      } else {
        toast(res.error ?? `Impossibile aggiornare ${svc.name}`, 'danger');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDisableRecommendedServices = async () => {
    const targets = services.filter((s) => s.state === 'active' && s.advice === 'Disabilita');
    if (targets.length === 0) {
      toast('Tutti i servizi consigliati risultano già disabilitati.', 'info');
      return;
    }
    setBusyId('__bulk_svcs__');
    try {
      let okCount = 0;
      for (const svc of targets) {
        const res = await window.krovex.debloat.setService(svc.id, true);
        if (res.ok) okCount += 1;
      }
      toast(`Disabilitati ${okCount}/${targets.length} servizi Windows consigliati.`, 'success');
      await scan();
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyAllRecommended = async () => {
    const appTargets = apps.filter((a) => a.installed && a.recommendation === 'Rimuovi');
    const svcTargets = services.filter((s) => s.state === 'active' && s.advice === 'Disabilita');
    if (appTargets.length === 0 && svcTargets.length === 0) {
      toast('Tutto il debloat consigliato è già stato applicato!', 'info');
      return;
    }
    setBusyId('__bulk_all__');
    try {
      let removedApps = 0;
      for (const app of appTargets) {
        const res = await window.krovex.debloat.removeApp(app.id);
        if (res.ok) removedApps += 1;
      }
      let disabledSvcs = 0;
      for (const svc of svcTargets) {
        const res = await window.krovex.debloat.setService(svc.id, true);
        if (res.ok) disabledSvcs += 1;
      }
      toast(
        `Completato: ${removedApps} app rimosse e ${disabledSvcs} servizi disabilitati.`,
        'success'
      );
      await scan();
    } finally {
      setBusyId(null);
    }
  };

  const toggleSelectInstall = (id: string) => {
    setSelectedInstallIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleInstallSingle = async (item: InstallableItem) => {
    setBusyId(`inst:${item.id}`);
    try {
      const res = await window.krovex.debloat.installItem(item.id);
      if (res.ok) {
        setInstalledNow((prev) => ({ ...prev, [item.id]: true }));
        toast(res.message ?? `${item.name} installato!`, 'success');
      } else {
        toast(res.error ?? `Errore installazione ${item.name}`, 'danger');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleInstallSelected = async () => {
    const targets = installables.filter((i) => selectedInstallIds.includes(i.id));
    if (targets.length === 0) {
      toast('Seleziona almeno un software o driver da installare.', 'info');
      return;
    }
    setBusyId('__bulk_install__');
    try {
      let okCount = 0;
      for (const item of targets) {
        const res = await window.krovex.debloat.installItem(item.id);
        if (res.ok) {
          okCount += 1;
          setInstalledNow((prev) => ({ ...prev, [item.id]: true }));
        }
      }
      toast(`Installazione completata: ${okCount}/${targets.length} pacchetti pronti.`, 'success');
    } finally {
      setBusyId(null);
    }
  };

  const handleInstallKrovexStart = async () => {
    setBusyId('__krovex_start_install__');
    try {
      const res = await window.krovex.debloat.installKrovexStart();
      if (res.ok) {
        toast(res.message ?? 'Krovex Start Menu applicato!', 'success');
      } else {
        toast(res.error ?? 'Impossibile installare Krovex Start Menu.', 'danger');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleUninstallKrovexStart = async () => {
    setBusyId('__krovex_start_uninstall__');
    try {
      const res = await window.krovex.debloat.uninstallKrovexStart();
      if (res.ok) {
        toast(res.message ?? 'Menu Start di Windows ripristinato!', 'success');
      } else {
        toast(res.error ?? 'Impossibile ripristinare il Menu Start.', 'danger');
      }
    } finally {
      setBusyId(null);
    }
  };

  const filteredInstallables = installables.filter((i) =>
    installCat === 'all' ? true : i.category === installCat
  );

  const installedRecommendedCount = apps.filter(
    (a) => a.installed && a.recommendation === 'Rimuovi'
  ).length;
  const activeRecommendedServicesCount = services.filter(
    (s) => s.state === 'active' && s.advice === 'Disabilita'
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <PackageX className="h-5 w-5 text-kx-accent" />
            <h1 className="text-xl font-bold tracking-tight text-white">
              Debloat &amp; Servizi Windows
            </h1>
            <Badge variant="neutral">Sicuro · Selettivo</Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">
            Rimuovi le app Windows preinstallate che non usi e disabilita in modo reversibile i
            servizi superflui in background.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void scan()} disabled={loading || busyId !== null}>
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Riscansiona
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={loading || busyId !== null || installedRecommendedCount === 0}
            onClick={() => void handleRemoveRecommendedApps()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Rimuovi app ({installedRecommendedCount})
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={loading || busyId !== null || activeRecommendedServicesCount === 0}
            onClick={() => void handleDisableRecommendedServices()}
          >
            <ServerCog className="h-3.5 w-3.5" />
            Disabilita servizi ({activeRecommendedServicesCount})
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={
              loading ||
              busyId !== null ||
              (installedRecommendedCount === 0 && activeRecommendedServicesCount === 0)
            }
            onClick={() => void handleApplyAllRecommended()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Applica tutto consigliato ({installedRecommendedCount + activeRecommendedServicesCount})
          </Button>
        </div>
      </div>

      {/* Warning banner */}
      <Card className="border-amber-500/35 bg-amber-500/5 p-3.5 text-xs text-amber-200/90">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Le app marcate <strong>Facoltativo</strong> e i servizi condizionali (es.{' '}
            <strong>Xbox / Bluetooth / Touch Keyboard / Smart Card</strong>) vanno toccati solo
            se sei sicuro di non usarli. I servizi possono essere ripristinati su <em>Manuale</em>{' '}
            in qualsiasi momento.
          </span>
        </div>
      </Card>

      {/* Krovex Start Menu (Opt-in custom Start Menu with Krovex logo) */}
      <Card className="border-kx-accent/35 bg-gradient-to-r from-kx-accent/10 via-kx-surface to-kx-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-kx border border-kx-accent/40 bg-kx-accent/15 text-kx-accent">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-white">Krovex Start Menu</h2>
                <Badge variant="accent">Facoltativo · Logo Krovex</Badge>
              </div>
              <p className="mt-0.5 text-xs text-kx-muted">
                Sostituisce il Menu Start di Windows con un menu rapido stile classico Dark e
                pulsante Start personalizzato con il logo <strong>Krovex</strong>. 100% reversibile
                in 1 click.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={busyId !== null}
              onClick={() => void handleInstallKrovexStart()}
            >
              <Download className="h-3.5 w-3.5" />
              {busyId === '__krovex_start_install__'
                ? 'Installazione...'
                : 'Installa Krovex Start'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyId !== null}
              onClick={() => void handleUninstallKrovexStart()}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {busyId === '__krovex_start_uninstall__'
                ? 'Ripristino...'
                : 'Ripristina Start Windows'}
            </Button>
          </div>
        </div>

        {/* Customizzazione Barra delle Applicazioni (Taskbar Gaming) */}
        <div className="mt-4 border-t border-kx-border/70 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-bold text-white">Barra delle Applicazioni (Taskbar Gaming)</h3>
                <Badge variant="neutral">Reversibile 1-Click</Badge>
              </div>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                Personalizza trasparenza/vetro scuro Krovex, allineamento icone, pulizia barra e auto-hide.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyId !== null}
              onClick={() =>
                void handleApplyTaskbar(
                  { style: 'default', alignment: 'center', cleanBar: false, autoHide: false },
                  'Barra delle applicazioni ripristinata ai valori predefiniti Windows!'
                )
              }
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ripristina Barra
            </Button>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {/* Stile Barra */}
            <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-kx-subtle">
                Stile Barra {!taskbar.openShellInstalled && '(richiede Krovex Start)'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'default', label: 'Predefinita' },
                    { id: 'transparent', label: 'Trasparente' },
                    { id: 'glass', label: 'Vetro Krovex' },
                    { id: 'opaque_dark', label: 'Opaca Dark' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busyId !== null}
                    onClick={() =>
                      void handleApplyTaskbar({ ...taskbar, style: opt.id })
                    }
                    className={`rounded-kx border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      taskbar.style === opt.id
                        ? 'border-kx-accent bg-kx-accent text-white'
                        : 'border-kx-border bg-kx-surface text-kx-muted hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Allineamento + Opzioni Rapide */}
            <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-kx-subtle">
                Allineamento & Pulizia
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'center', label: 'Icone Centrate' },
                    { id: 'left', label: 'Icone a Sinistra' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busyId !== null}
                    onClick={() =>
                      void handleApplyTaskbar({ ...taskbar, alignment: opt.id })
                    }
                    className={`rounded-kx border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      taskbar.alignment === opt.id
                        ? 'border-kx-accent bg-kx-accent text-white'
                        : 'border-kx-border bg-kx-surface text-kx-muted hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    void handleApplyTaskbar({ ...taskbar, cleanBar: !taskbar.cleanBar })
                  }
                  className={`rounded-kx border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    taskbar.cleanBar
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-kx-border bg-kx-surface text-kx-muted hover:text-white'
                  }`}
                >
                  {taskbar.cleanBar ? '✓ Barra Pulita' : 'Barra Pulita'}
                </button>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    void handleApplyTaskbar({ ...taskbar, autoHide: !taskbar.autoHide })
                  }
                  className={`rounded-kx border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    taskbar.autoHide
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-kx-border bg-kx-surface text-kx-muted hover:text-white'
                  }`}
                >
                  {taskbar.autoHide ? '✓ Auto-Hide' : 'Auto-Hide'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Section 1: Programmi Windows da disinstallare */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">1. Programmi Windows da disinstallare</h2>
            <p className="text-[11px] text-kx-muted">
              Puoi rimuovere tranquillamente le app Microsoft preinstallate che non utilizzi.
            </p>
          </div>
          <span className="font-mono text-[11px] text-kx-muted">
            {apps.filter((a) => a.installed).length}/{apps.length} installate
          </span>
        </div>

        <div className="overflow-hidden rounded-kx border border-kx-border">
          <div className="grid grid-cols-[1fr_110px_115px_120px] border-b border-kx-border bg-kx-bg/80 px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-kx-subtle">
            <span>Applicazione</span>
            <span>Cosa fare</span>
            <span>Stato</span>
            <span className="text-right">Azione</span>
          </div>

          <div className="divide-y divide-kx-border/60">
            {apps.map((app) => {
              const isBusy = busyId === `app:${app.id}` || busyId === '__bulk_apps__';
              return (
                <div
                  key={app.id}
                  className="grid grid-cols-[1fr_110px_115px_120px] items-center px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium text-white">{app.name}</span>
                  <span>
                    <Badge variant={app.recommendation === 'Rimuovi' ? 'accent' : 'warning'}>
                      {app.recommendation}
                    </Badge>
                  </span>
                  <span>
                    {loading ? (
                      <span className="text-kx-subtle">...</span>
                    ) : app.installed ? (
                      <span className="font-mono text-[11px] text-amber-300">Installata</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Rimossa
                      </span>
                    )}
                  </span>
                  <div className="text-right">
                    {app.installed ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId !== null}
                        onClick={() => void handleRemoveApp(app)}
                      >
                        <Trash2 className="h-3 w-3" />
                        {isBusy ? '...' : 'Rimuovi'}
                      </Button>
                    ) : (
                      <span className="font-mono text-[11px] text-kx-subtle">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Section 2: Servizi Windows */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ServerCog className="h-4 w-4 text-kx-accent" />
            <div>
              <h2 className="text-sm font-bold text-white">2. Servizi Windows da disattivare</h2>
              <p className="text-[11px] text-kx-muted">
                Disattivazione sicura e 100% reversibile (richiede privilegi di Amministratore).
              </p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-kx-muted">
            {services.filter((s) => s.state === 'disabled').length}/{services.length} disabilitati
          </span>
        </div>

        <div className="overflow-hidden rounded-kx border border-kx-border">
          <div className="grid grid-cols-[1fr_190px_110px_130px] border-b border-kx-border bg-kx-bg/80 px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-kx-subtle">
            <span>Servizio</span>
            <span>Consiglio</span>
            <span>Stato</span>
            <span className="text-right">Azione</span>
          </div>

          <div className="divide-y divide-kx-border/60">
            {services.map((svc) => {
              const isBusy = busyId === `svc:${svc.id}`;
              return (
                <div
                  key={svc.id}
                  className="grid grid-cols-[1fr_190px_110px_130px] items-center gap-2 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-medium text-white">{svc.name}</div>
                    <div className="font-mono text-[10px] text-kx-subtle">
                      {svc.serviceNames.join(', ')}
                    </div>
                  </div>
                  <span className="text-[11px] text-kx-muted">{svc.advice}</span>
                  <span>
                    {loading ? (
                      <span className="text-kx-subtle">...</span>
                    ) : svc.state === 'disabled' ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Disabled
                      </span>
                    ) : svc.state === 'missing' ? (
                      <span className="font-mono text-[11px] text-kx-subtle">Non presente</span>
                    ) : (
                      <span className="font-mono text-[11px] text-amber-300">{svc.startType}</span>
                    )}
                  </span>
                  <div className="text-right">
                    {svc.state === 'missing' ? (
                      <span className="font-mono text-[11px] text-kx-subtle">—</span>
                    ) : svc.state === 'disabled' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId !== null}
                        onClick={() => void handleToggleService(svc, false)}
                      >
                        <RotateCcw className="h-3 w-3" />
                        {isBusy ? '...' : 'Ripristina'}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId !== null}
                        onClick={() => void handleToggleService(svc, true)}
                      >
                        {isBusy ? '...' : 'Disabilita'}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Section 3: Quick Software & Drivers Installer (Official Winget) */}
      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-kx-accent" />
            <div>
              <h2 className="text-sm font-bold text-white">
                3. Installazione Rapida Software &amp; Driver (Winget Ufficiale)
              </h2>
              <p className="text-[11px] text-kx-muted">
                Scarica e installa le ultime versioni ufficiali (NVIDIA App, Intel DSA, Brave,
                Discord, Steam, OBS, Visual C++ e utility) in 1 click.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            disabled={busyId !== null || selectedInstallIds.length === 0}
            onClick={() => void handleInstallSelected()}
          >
            <Download className="h-3.5 w-3.5" />
            {busyId === '__bulk_install__'
              ? 'Installazione...'
              : `Installa selezionati (${selectedInstallIds.length})`}
          </Button>
        </div>

        {/* Category Filter */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {(['all', 'driver', 'browser', 'gaming', 'utility'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setInstallCat(cat)}
              className={cn(
                'rounded-kx border px-2.5 py-1 text-[11px] font-medium transition-colors',
                installCat === cat
                  ? 'border-kx-accent bg-kx-accent text-white'
                  : 'border-kx-border bg-kx-bg text-kx-muted hover:text-kx-text'
              )}
            >
              {INSTALL_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="grid gap-2.5 md:grid-cols-2">
          {filteredInstallables.map((item) => {
            const selected = selectedInstallIds.includes(item.id);
            const isBusy = busyId === `inst:${item.id}` || busyId === '__bulk_install__';
            const done = Boolean(installedNow[item.id]);
            return (
              <div
                key={item.id}
                className={cn(
                  'flex items-start justify-between gap-3 rounded-kx border p-3 transition-colors',
                  done
                    ? 'border-emerald-500/35 bg-emerald-500/[0.05]'
                    : selected
                      ? 'border-kx-accent/40 bg-kx-accent/[0.05]'
                      : 'border-kx-border bg-kx-bg/50'
                )}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleSelectInstall(item.id)}
                    aria-label={item.name}
                    className="mt-1 h-4 w-4 cursor-pointer accent-[#FF4B2B]"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">{item.name}</span>
                      <Badge variant={item.category === 'driver' ? 'accent' : 'neutral'}>
                        {INSTALL_CATEGORY_LABELS[item.category]}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-kx-muted">{item.description}</p>
                    {item.wingetId && (
                      <p className="mt-0.5 font-mono text-[10px] text-kx-subtle">
                        winget: {item.wingetId}
                      </p>
                    )}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant={done ? 'ghost' : 'secondary'}
                  disabled={busyId !== null}
                  onClick={() => void handleInstallSingle(item)}
                  className="shrink-0"
                >
                  {item.method === 'url' ? (
                    <ExternalLink className="h-3 w-3" />
                  ) : done ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Download className="h-3 w-3" />
                  )}
                  {isBusy ? '...' : item.method === 'url' ? 'Apri' : done ? 'Fatto' : 'Installa'}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
