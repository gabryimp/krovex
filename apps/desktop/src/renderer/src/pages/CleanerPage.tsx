import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Cpu, RefreshCw, ShieldCheck, Trash2, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  ActiveProcessEntry,
  CleanerCategoryId,
  CleanerRunResult,
  CleanerScanResult,
  GhostDevicesScanResult,
  StartupItem,
} from '@krovex/shared';
import {
  Badge,
  Button,
  Card,
  StaggerContainer,
  StaggerItem,
  Tabs,
  Toggle,
  toast,
} from '@/components/ui';

type CleanerTab = 'cleaner' | 'startup' | 'processes';

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function CleanerPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<CleanerTab>('cleaner');

  const [scanResult, setScanResult] = useState<CleanerScanResult | null>(null);
  const [selected, setSelected] = useState<Set<CleanerCategoryId>>(new Set());
  const [dryRun, setDryRun] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [lastRun, setLastRun] = useState<CleanerRunResult | null>(null);

  const [startupItems, setStartupItems] = useState<StartupItem[]>([]);
  const [startupFilter, setStartupFilter] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [loadingStartup, setLoadingStartup] = useState(false);

  const [processes, setProcesses] = useState<ActiveProcessEntry[]>([]);
  const [processSearch, setProcessSearch] = useState('');
  const [loadingProcesses, setLoadingProcesses] = useState(false);
  const [killingPid, setKillingPid] = useState<number | null>(null);
  const [repairing, setRepairing] = useState(false);

  const [ghostScan, setGhostScan] = useState<GhostDevicesScanResult | null>(null);
  const [scanningGhosts, setScanningGhosts] = useState(false);
  const [removingGhosts, setRemovingGhosts] = useState(false);
  const [cleaningRam, setCleaningRam] = useState(false);

  const handleCleanRam = async () => {
    if (!window.krovex) return;
    setCleaningRam(true);
    try {
      const res = await window.krovex.cleaner.cleanRamStandby();
      if (!res.ok) {
        toast(res.error ?? 'RAM trim failed', 'warning');
      } else {
        toast(
          `RAM trimmed: +${res.freedMb} MB freed (${res.trimmedProcesses} processes optimized)`,
          'success'
        );
      }
    } finally {
      setCleaningRam(false);
    }
  };

  const handleScanGhosts = async () => {
    if (!window.krovex) return;
    setScanningGhosts(true);
    try {
      const res = await window.krovex.cleaner.scanGhostDevices();
      setGhostScan(res);
      toast(`Found ${res.count} disconnected ghost device(s)`, res.count > 0 ? 'info' : 'success');
    } catch {
      toast('Unable to scan ghost devices', 'danger');
    } finally {
      setScanningGhosts(false);
    }
  };

  const handleRemoveGhosts = async () => {
    if (!window.krovex) return;
    setRemovingGhosts(true);
    try {
      const res = await window.krovex.cleaner.removeGhostDevices();
      if (!res.ok) {
        toast(res.error ?? 'Failed to remove ghost devices', 'warning');
      } else {
        toast(`Removed ${res.removedCount} ghost device(s)`, 'success');
      }
      const next = await window.krovex.cleaner.scanGhostDevices();
      setGhostScan(next);
    } finally {
      setRemovingGhosts(false);
    }
  };

  const handleScan = useCallback(async (preserveLastRun = false) => {
    if (!window.krovex) return;
    setScanning(true);
    if (!preserveLastRun) setLastRun(null);
    try {
      const res = await window.krovex.cleaner.scan();
      setScanResult(res);
      setSelected(
        new Set(res.categories.filter((c) => c.defaultSelected && c.bytes > 0).map((c) => c.id))
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to scan disk caches', 'danger');
    } finally {
      setScanning(false);
    }
  }, []);

  const loadStartup = useCallback(async () => {
    if (!window.krovex) return;
    setLoadingStartup(true);
    try {
      const items = await window.krovex.cleaner.listStartup();
      setStartupItems(items);
    } finally {
      setLoadingStartup(false);
    }
  }, []);

  const loadProcesses = useCallback(async () => {
    if (!window.krovex) return;
    setLoadingProcesses(true);
    try {
      const list = await window.krovex.cleaner.listProcesses();
      setProcesses(list);
    } finally {
      setLoadingProcesses(false);
    }
  }, []);

  const handleKillProcess = async (proc: ActiveProcessEntry) => {
    if (!window.krovex || proc.protected) return;
    setKillingPid(proc.pid);
    try {
      const res = await window.krovex.cleaner.killProcess(proc.pid);
      if (res.ok) {
        setProcesses((prev) => prev.filter((p) => p.pid !== proc.pid));
        toast(`Closed ${proc.name} (PID ${proc.pid})`, 'info');
      } else {
        toast(res.error ?? `Failed to close ${proc.name}`, 'danger');
      }
    } finally {
      setKillingPid(null);
    }
  };

  useEffect(() => {
    if (tab === 'cleaner' && !scanResult) void handleScan();
    if (tab === 'startup') void loadStartup();
    if (tab === 'processes' && processes.length === 0) void loadProcesses();
  }, [tab, scanResult, processes.length, handleScan, loadStartup, loadProcesses]);

  // Auto-sync startup apps with Windows Task Manager whenever the window regains focus
  useEffect(() => {
    if (tab !== 'startup') return;
    const onFocus = () => {
      void loadStartup();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [tab, loadStartup]);

  const toggleCategory = (id: CleanerCategoryId) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedBytes = useMemo(() => {
    if (!scanResult) return 0;
    return scanResult.categories
      .filter((c) => selected.has(c.id))
      .reduce((acc, c) => acc + c.bytes, 0);
  }, [scanResult, selected]);

  const handleClean = async () => {
    if (!window.krovex || selected.size === 0) return;
    setCleaning(true);
    try {
      const res = await window.krovex.cleaner.clean({
        categoryIds: Array.from(selected),
        dryRun,
      });
      setLastRun(res);
      toast(
        res.dryRun
          ? `Dry-run: would free ${formatBytes(res.freedBytes)} (${res.deletedFiles} files)`
          : `Freed ${formatBytes(res.freedBytes)} (${res.deletedFiles} files)`,
        'success'
      );
      if (!res.dryRun) {
        await handleScan(true);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Cleaner failed', 'danger');
    } finally {
      setCleaning(false);
    }
  };

  const handleToggleStartup = async (item: StartupItem, enabled: boolean) => {
    if (!window.krovex) return;
    const updated = await window.krovex.cleaner.toggleStartup(item.id, enabled);
    setStartupItems(updated);
    const refreshed = updated.find((u) => u.name.toLowerCase() === item.name.toLowerCase() && u.source === item.source);
    if (refreshed && refreshed.enabled !== enabled) {
      toast(`Permessi Amministratore richiesti per modificare ${item.name} (${item.source}).`, 'warning');
      return;
    }
    toast(`${item.name} ${enabled ? 'attivato' : 'disattivato'} all'avvio (sincronizzato con Windows)`, 'info');
  };

  const handleRepairSystem = async () => {
    if (!window.krovex) return;
    setRepairing(true);
    toast('Running DISM RestoreHealth + SFC /scannow (may take a few minutes)...', 'info');
    try {
      const res = await window.krovex.cleaner.repairSystemFiles();
      if (res.ok) {
        toast(`System repair finished (${res.summary ?? 'OK'})`, 'success');
      } else {
        toast(res.error ?? 'System repair failed', 'danger');
      }
    } finally {
      setRepairing(false);
    }
  };

  return (
    <StaggerContainer className="space-y-5">
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-kx-text">
            {t('pages.cleaner.title')}
          </h1>
          <p className="mt-1 text-xs text-kx-muted">{t('pages.cleaner.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            loading={repairing}
            onClick={() => void handleRepairSystem()}
          >
            <Wrench className="h-3.5 w-3.5" />
            {t('ui.cleaner.repairSystem')}
          </Button>
          <Tabs<CleanerTab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'cleaner', label: t('ui.cleaner.systemCleanerTab') },
              { value: 'startup', label: t('ui.cleaner.startupManagerTab') },
              { value: 'processes', label: 'Processi Attivi' },
            ]}
          />
        </div>
      </StaggerItem>

      {tab === 'cleaner' && (
        <>
          <StaggerItem>
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-kx-border pb-4">
                <div>
                  <span className="text-xs text-kx-muted">{t('ui.cleaner.selectedToClean')}</span>
                  <div className="tabular-nums-mono mt-0.5 text-2xl font-semibold text-kx-accent">
                    {formatBytes(selectedBytes)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 rounded-kx border border-kx-border bg-kx-bg px-3 py-1.5 text-xs">
                    <span className="text-kx-muted">{t('ui.cleaner.dryRun')}</span>
                    <Toggle checked={dryRun} onChange={setDryRun} label={t('ui.cleaner.dryRun')} />
                  </div>
                  <Button size="sm" variant="secondary" loading={scanning} onClick={() => void handleScan()}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    {t('pages.cleaner.scanNow')}
                  </Button>
                  <Button
                    size="sm"
                    loading={cleaning}
                    disabled={selected.size === 0}
                    onClick={() => void handleClean()}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {dryRun ? t('ui.cleaner.simulateClean') : t('ui.cleaner.cleanSelected')}
                  </Button>
                </div>
              </div>

              {lastRun && (
                <div className="mt-4 flex items-center justify-between rounded-kx border border-kx-success/30 bg-kx-success-muted px-3.5 py-2.5 text-xs text-kx-success">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {lastRun.dryRun ? 'Dry-run complete: would free ' : 'Freed '}
                      <strong>{formatBytes(lastRun.freedBytes)}</strong> ({lastRun.deletedFiles}{' '}
                      files{lastRun.skippedLockedFiles > 0 ? `, ${lastRun.skippedLockedFiles} locked skipped` : ''})
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-3 divide-y divide-kx-border/60">
                {(scanResult?.categories ?? []).map((cat) => {
                  const isChecked = selected.has(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className="flex cursor-pointer items-center justify-between gap-4 py-3.5 transition-colors hover:bg-kx-surface-hover/40"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCategory(cat.id)}
                          className="mt-1 h-3.5 w-3.5 accent-kx-accent"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-kx-text">{cat.name}</span>
                            {cat.requiresAdmin && <Badge variant="neutral">Admin</Badge>}
                          </div>
                          <p className="mt-0.5 text-xs text-kx-muted">{cat.description}</p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="tabular-nums-mono text-xs font-semibold text-kx-text">
                          {formatBytes(cat.bytes)}
                        </p>
                        <p className="tabular-nums-mono text-[10px] text-kx-subtle">
                          {cat.fileCount.toLocaleString()} {t('ui.cleaner.files')}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-kx-border pt-3 text-[11px] text-kx-muted">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-kx-success" />
                <span>{t('ui.cleaner.whitelistedNote')}</span>
              </div>
            </Card>
          </StaggerItem>

          {/* Ghost Devices Cleaner Card */}
          <StaggerItem>
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-kx border border-kx-border-strong bg-kx-bg text-kx-accent">
                    <Cpu className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-kx-text">Ghost Devices Cleaner</h3>
                      {ghostScan && (
                        <Badge variant={ghostScan.count > 0 ? 'warning' : 'success'}>
                          {ghostScan.count} ghost(s)
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-kx-muted">
                      Scans and removes old unplugged USB, audio, controller and driver entries from
                      Device Manager. Currently plugged-in devices are never touched.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={cleaningRam}
                    onClick={() => void handleCleanRam()}
                  >
                    <Cpu className="h-3.5 w-3.5 text-kx-accent" />
                    Clean RAM Standby
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={scanningGhosts}
                    onClick={() => void handleScanGhosts()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Scan Ghosts
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={removingGhosts}
                    disabled={!ghostScan || ghostScan.count === 0}
                    onClick={() => void handleRemoveGhosts()}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Ghosts
                  </Button>
                </div>
              </div>

              {ghostScan && ghostScan.devices.length > 0 && (
                <div className="max-h-40 overflow-y-auto rounded-kx border border-kx-border bg-kx-bg/60 p-2.5">
                  <ul className="space-y-1 text-[11px]">
                    {ghostScan.devices.slice(0, 25).map((d) => (
                      <li key={d.instanceId} className="flex items-center justify-between gap-3">
                        <span className="truncate text-kx-text">{d.name}</span>
                        <span className="shrink-0 font-mono text-[10px] text-kx-muted">
                          {d.deviceClass}
                        </span>
                      </li>
                    ))}
                    {ghostScan.devices.length > 25 && (
                      <li className="pt-1 text-kx-muted">
                        + {ghostScan.devices.length - 25} more disconnected devices
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </Card>
          </StaggerItem>
        </>
      )}

      {tab === 'startup' && (() => {
        const enabledCount = startupItems.filter((i) => i.enabled).length;
        const disabledCount = startupItems.length - enabledCount;
        const filteredStartup = startupItems.filter((i) =>
          startupFilter === 'all' ? true : startupFilter === 'enabled' ? i.enabled : !i.enabled
        );
        return (
        <StaggerItem className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${startupItems.length})` },
                  { id: 'enabled', label: `Active (${enabledCount})` },
                  { id: 'disabled', label: `Disabled (${disabledCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStartupFilter(f.id)}
                  className={`rounded-kx border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    startupFilter === f.id
                      ? 'border-kx-accent bg-kx-accent text-white'
                      : 'border-kx-border bg-kx-bg text-kx-muted hover:text-kx-text'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <Button size="sm" variant="secondary" loading={loadingStartup} onClick={() => void loadStartup()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('ui.common.refresh')}
            </Button>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="divide-y divide-kx-border/60">
              {filteredStartup.length === 0 ? (
                <div className="p-6 text-center text-xs text-kx-muted">
                  {loadingStartup ? '...' : t('ui.cleaner.noStartupEntries')}
                </div>
              ) : (
                filteredStartup.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-kx-surface-hover/50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm font-medium ${item.enabled ? 'text-kx-text' : 'text-kx-muted line-through'}`}>
                          {item.name}
                        </span>
                        <Badge variant={item.enabled ? 'success' : 'neutral'}>
                          {item.enabled ? 'ON' : 'OFF'}
                        </Badge>
                        <Badge variant="neutral">{item.source}</Badge>
                        <Badge
                          variant={
                            item.impact === 'high'
                              ? 'danger'
                              : item.impact === 'medium'
                                ? 'warning'
                                : 'success'
                          }
                        >
                          {item.impact} impact
                        </Badge>
                      </div>
                      <p className="mt-1 truncate font-mono text-[11px] text-kx-muted">
                        {item.command}
                      </p>
                    </div>

                    <Toggle
                      checked={item.enabled}
                      disabled={!item.canToggle}
                      onChange={(enabled) => void handleToggleStartup(item, enabled)}
                      label={`Toggle ${item.name} startup`}
                    />
                  </div>
                ))
              )}
            </div>
          </Card>
        </StaggerItem>
        );
      })()}

      {tab === 'processes' && (() => {
        const q = processSearch.trim().toLowerCase();
        const filtered = processes.filter((p) =>
          !q ? true : p.name.toLowerCase().includes(q) || String(p.pid).includes(q)
        );
        const totalRamMb = processes.reduce((acc, p) => acc + p.ramMb, 0);
        return (
          <StaggerItem className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={processSearch}
                  onChange={(e) => setProcessSearch(e.target.value)}
                  placeholder="Cerca app o PID..."
                  className="h-8 w-56 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-kx-text focus:border-kx-accent focus:outline-none"
                />
                <Badge variant="neutral">{processes.length} processi</Badge>
                <Badge variant="accent">{(totalRamMb / 1024).toFixed(2)} GB RAM</Badge>
              </div>
              <Button size="sm" variant="secondary" loading={loadingProcesses} onClick={() => void loadProcesses()}>
                <RefreshCw className="h-3.5 w-3.5" />
                {t('ui.common.refresh')}
              </Button>
            </div>

            <Card padding="none" className="overflow-hidden">
              <div className="max-h-[460px] divide-y divide-kx-border/60 overflow-y-auto">
                {filtered.length === 0 ? (
                  <div className="p-6 text-center text-xs text-kx-muted">
                    {loadingProcesses ? 'Scansione processi...' : 'Nessun processo trovato.'}
                  </div>
                ) : (
                  filtered.map((proc) => (
                    <div
                      key={proc.pid}
                      className="flex items-center justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-kx-surface-hover/50"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="truncate text-xs font-medium text-kx-text">{proc.name}</span>
                        <span className="font-mono text-[10px] text-kx-muted">PID {proc.pid}</span>
                        {proc.protected && <Badge variant="neutral">Sistema</Badge>}
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="w-20 text-right font-mono text-xs text-kx-text">
                          {proc.ramMb.toFixed(1)} MB
                        </span>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={proc.protected || killingPid === proc.pid}
                          loading={killingPid === proc.pid}
                          onClick={() => void handleKillProcess(proc)}
                        >
                          Termina
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </StaggerItem>
        );
      })()}
    </StaggerContainer>
  );
}
