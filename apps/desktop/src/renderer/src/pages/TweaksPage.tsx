import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  Gamepad2,
  Info,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Undo2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  FiveMPcCheckReport,
  HelperStatus,
  TweakCategory,
  TweakRisk,
  TweakStep,
  TweakWithState,
} from '@krovex/shared';
import {
  BUILTIN_PRESETS,
  computeCombinedProfile,
  type BuiltinPreset,
  type BuiltinPresetKind,
} from '@/data/builtinPresets';
import { trackDesktopEvent } from '@/lib/analytics';
import { DebloatPanel } from '@/components/guide/DebloatPanel';
import {
  Badge,
  Button,
  Card,
  Modal,
  Skeleton,
  StaggerContainer,
  StaggerItem,
  Tabs,
  Toggle,
  toast,
} from '@/components/ui';

function formatStepTarget(step: TweakStep): string {
  switch (step.type) {
    case 'registry':
      return `${step.hive}\\${step.path}\\${step.name} = ${step.value} (${step.valueType})`;
    case 'nic_registry':
      return `HKLM\\...\\Tcpip\\Interfaces\\*\\${step.name} = ${step.value} (${step.valueType})`;
    case 'service':
      return `Service ${step.serviceName} -> ${step.startMode}`;
    case 'powercfg':
      return `powercfg -> ${step.action}`;
    case 'netsh':
      return `netsh ${step.command}`;
    case 'dns':
      return `DNS -> ${step.primary}, ${step.secondary} + ipconfig /flushdns`;
  }
}

export function TweaksPage() {
  const { t } = useTranslation();

  const [status, setStatus] = useState<HelperStatus | null>(null);
  const [tweaks, setTweaks] = useState<TweakWithState[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [elevating, setElevating] = useState(false);

  const [viewMode, setViewMode] = useState<'presets' | 'tweaks' | 'debloat'>('presets');
  const [presetFilter, setPresetFilter] = useState<'all' | BuiltinPresetKind>('all');
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>([]);
  const [combinedReviewOpen, setCombinedReviewOpen] = useState(false);

  const [fiveMReport, setFiveMReport] = useState<FiveMPcCheckReport | null>(null);
  const [checkingFiveM, setCheckingFiveM] = useState(false);
  const [repairingFiveM, setRepairingFiveM] = useState(false);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | TweakCategory>('all');
  const [risk, setRisk] = useState<'all' | TweakRisk>('all');

  const [reviewOpen, setReviewOpen] = useState(false);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [creatingRestorePoint, setCreatingRestorePoint] = useState(false);
  const [infoTweak, setInfoTweak] = useState<TweakWithState | null>(null);
  const [importedPreset, setImportedPreset] = useState<{
    name: string;
    author: string;
    tweakIds: string[];
  } | null>(null);

  const refresh = useCallback(async () => {
    if (!window.krovex) {
      setLoading(false);
      return;
    }
    try {
      const [st, list] = await Promise.all([
        window.krovex.tweaks.getStatus(),
        window.krovex.tweaks.list(),
      ]);
      setStatus(st);
      setTweaks(list);
    } catch {
      toast('Failed to communicate with Krovex Helper', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleElevate = async () => {
    if (!window.krovex) return;
    setElevating(true);
    try {
      const st = await window.krovex.tweaks.requestElevation();
      setStatus(st);
      if (st.elevated) {
        toast('Krovex Helper elevated with Administrator privileges', 'success');
        await refresh();
      } else {
        toast('UAC elevation was cancelled or failed', 'warning');
      }
    } finally {
      setElevating(false);
    }
  };

  const handleToggle = async (item: TweakWithState, nextEnabled: boolean) => {
    if (!window.krovex || busyId === item.id) return;
    const prevApplied = item.applied;
    setBusyId(item.id);
    // Instant optimistic toggle feedback
    setTweaks((prev) =>
      prev.map((t) => (t.id === item.id ? { ...t, applied: nextEnabled } : t))
    );
    try {
      const res = nextEnabled
        ? await window.krovex.tweaks.apply(item.id)
        : await window.krovex.tweaks.revert(item.id);

      if (!res.ok) {
        setTweaks((prev) =>
          prev.map((t) => (t.id === item.id ? { ...t, applied: prevApplied } : t))
        );
        toast(res.error ?? 'Operation failed', 'danger');
      } else {
        trackDesktopEvent('tweak', `${nextEnabled ? 'apply' : 'revert'}:${item.id}`);
        toast(
          nextEnabled
            ? `Applied: ${item.title}${res.requiresReboot ? ' (reboot required)' : ''}`
            : `Reverted: ${item.title}`,
          nextEnabled ? 'success' : 'info'
        );
      }
      await refresh();
    } catch {
      setTweaks((prev) =>
        prev.map((t) => (t.id === item.id ? { ...t, applied: prevApplied } : t))
      );
      toast('Failed to communicate with Krovex Helper', 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyRecommended = async () => {
    if (!window.krovex) return;
    setReviewOpen(false);
    setBusyId('__recommended__');
    try {
      const results = await window.krovex.tweaks.applyRecommended();
      const okCount = results.filter((r) => r.ok).length;
      const failCount = results.length - okCount;
      if (failCount > 0) {
        toast(`Applied ${okCount}, failed ${failCount} (check elevation or Logs)`, 'warning');
      } else {
        toast(`Applied ${okCount} recommended tweaks with backup`, 'success');
      }
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleRevertLast = async () => {
    if (!window.krovex) return;
    setBusyId('__revert_last__');
    try {
      const res = await window.krovex.tweaks.revertLast();
      if (!res.ok) {
        toast(res.error ?? 'Nothing to revert', 'info');
      } else {
        toast(`Reverted last tweak (${res.tweakId})`, 'success');
      }
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateRestorePoint = async () => {
    if (!window.krovex) return;
    setCreatingRestorePoint(true);
    try {
      const res = await window.krovex.bios.createRestorePoint();
      if (res.ok) {
        toast('Punto di ripristino Windows creato con successo!', 'success');
      } else {
        toast(res.error ?? 'Impossibile creare il punto di ripristino.', 'danger');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Errore punto di ripristino', 'danger');
    } finally {
      setCreatingRestorePoint(false);
    }
  };

  const handleRestoreAll = async () => {
    if (!window.krovex) return;
    setRestoreConfirmOpen(false);
    setBusyId('__restore_all__');
    try {
      const results = await window.krovex.tweaks.restoreAll();
      toast(`Restored ${results.filter((r) => r.ok).length} tweaks to defaults`, 'success');
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreCategory = async (cat: TweakCategory) => {
    if (!window.krovex) return;
    const targets = tweaks.filter((tw) => tw.category === cat && tw.applied);
    if (targets.length === 0) {
      toast(`No active tweaks in ${cat}`, 'info');
      return;
    }
    setBusyId('__restore_cat__');
    try {
      let okCount = 0;
      for (const tw of targets) {
        const res = await window.krovex.tweaks.revert(tw.id);
        if (res.ok) okCount += 1;
      }
      toast(`Ripristinati ${okCount} tweak nella categoria ${cat}`, 'success');
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleExportPreset = async () => {
    if (!window.krovex) return;
    const res = await window.krovex.presets.exportCurrent('Krovex Competitive Preset');
    if (res.ok && res.filePath) {
      toast(`Exported preset (${res.count ?? 0} tweaks) to ${res.filePath}`, 'success');
    }
  };

  const handlePickImportPreset = async () => {
    if (!window.krovex) return;
    const res = await window.krovex.presets.pickImportFile();
    if (!res.ok) {
      if (res.error) toast(res.error, 'danger');
      return;
    }
    setImportedPreset({
      name: res.name ?? 'Community Preset',
      author: res.author ?? 'Community',
      tweakIds: res.tweakIds ?? [],
    });
  };

  const handleApplyImportedPreset = async () => {
    if (!window.krovex || !importedPreset) return;
    const ids = importedPreset.tweakIds;
    setImportedPreset(null);
    setBusyId('__preset__');
    try {
      const results = await window.krovex.presets.applyList(ids);
      const okCount = results.filter((r) => r.ok).length;
      toast(`Applied ${okCount}/${ids.length} tweaks from preset`, okCount > 0 ? 'success' : 'warning');
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const togglePresetSelection = (preset: BuiltinPreset) => {
    setSelectedPresetIds((prev) => {
      if (prev.includes(preset.id)) {
        return prev.filter((id) => id !== preset.id);
      }
      if (preset.kind === 'gpu') {
        // Only one GPU vendor active at a time
        const withoutOtherGpu = prev.filter((id) => {
          const item = BUILTIN_PRESETS.find((p) => p.id === id);
          return item?.kind !== 'gpu';
        });
        return [...withoutOtherGpu, preset.id];
      }
      return [...prev, preset.id];
    });
  };

  const tweakById = useMemo(() => new Map(tweaks.map((item) => [item.id, item])), [tweaks]);

  const combinedPlan = useMemo(
    () => computeCombinedProfile(selectedPresetIds, tweakById),
    [selectedPresetIds, tweakById]
  );

  const runFiveMPcCheck = useCallback(async () => {
    if (!window.krovex) return;
    setCheckingFiveM(true);
    try {
      const report = await window.krovex.tweaks.checkFiveMPcCheck();
      setFiveMReport(report);
    } catch {
      toast('Unable to run FiveM PC-Check verification', 'warning');
    } finally {
      setCheckingFiveM(false);
    }
  }, []);

  const handleRepairFiveMServices = async () => {
    if (!window.krovex) return;
    setRepairingFiveM(true);
    try {
      const report = await window.krovex.tweaks.repairFiveMPcCheck();
      setFiveMReport(report);
      if (report.error) {
        toast(report.error, 'warning');
      } else if (report.ready) {
        toast('All FiveM PC-Check services and Windows Defender are active', 'success');
      } else {
        toast(
          `${report.unhealthyCount} service(s) still require attention or a Windows reboot`,
          'warning'
        );
      }
    } finally {
      setRepairingFiveM(false);
    }
  };

  useEffect(() => {
    if (combinedPlan.fiveMSafeMode) {
      void runFiveMPcCheck();
    }
  }, [combinedPlan.fiveMSafeMode, runFiveMPcCheck]);

  const handleApplyCombinedProfile = async () => {
    if (!window.krovex || combinedPlan.tweakIds.length === 0) return;
    const pendingIds = combinedPlan.tweakIds.filter((id) => {
      const item = tweakById.get(id);
      return item && item.supported && !item.applied;
    });
    const idsToApply = pendingIds.length > 0 ? pendingIds : combinedPlan.tweakIds;
    setCombinedReviewOpen(false);
    setBusyId('__combined__');
    for (const p of combinedPlan.selectedPresets) {
      trackDesktopEvent('preset', p.name);
    }
    try {
      const results = await window.krovex.presets.applyList(idsToApply);
      const okCount = results.filter((r) => r.ok).length;
      const failCount = results.length - okCount;
      const label = combinedPlan.fiveMSafeMode ? 'FiveM Safe Profile' : 'Combined Performance Profile';
      if (failCount > 0) {
        toast(
          `${label}: applied ${okCount}/${idsToApply.length} (check UAC elevation or Logs)`,
          'warning'
        );
      } else {
        toast(`${label} applied (${okCount} tweaks with DPAPI backup)`, 'success');
      }
      await refresh();
      if (combinedPlan.fiveMSafeMode) {
        await runFiveMPcCheck();
      }
    } finally {
      setBusyId(null);
    }
  };

  const visiblePresets = useMemo(
    () =>
      presetFilter === 'all'
        ? BUILTIN_PRESETS
        : BUILTIN_PRESETS.filter((p) => p.kind === presetFilter),
    [presetFilter]
  );

  const combinedTweaks = useMemo(
    () =>
      combinedPlan.tweakIds
        .map((id) => tweakById.get(id))
        .filter((item): item is TweakWithState => Boolean(item)),
    [combinedPlan.tweakIds, tweakById]
  );

  const heldBackTweaks = useMemo(
    () =>
      combinedPlan.heldBackIds
        .map((id) => tweakById.get(id))
        .filter((item): item is TweakWithState => Boolean(item)),
    [combinedPlan.heldBackIds, tweakById]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tweaks.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (risk !== 'all' && item.risk !== risk) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [tweaks, search, category, risk]);

  const pendingRecommended = useMemo(
    () => tweaks.filter((t) => t.recommended && !t.applied && t.supported),
    [tweaks]
  );

  const backedUpCount = useMemo(() => tweaks.filter((t) => t.hasBackup).length, [tweaks]);

  return (
    <StaggerContainer className="space-y-5">
      {/* Header */}
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">
              {t('pages.tweaks.title')}
            </h1>
            <Badge
              variant={status?.elevated ? 'success' : status?.connected ? 'warning' : 'danger'}
              dot
              pulse={Boolean(status?.connected)}
            >
              {status?.elevated
                ? t('ui.tweaks.helperElevated')
                : status?.connected
                  ? t('ui.tweaks.helperStandard')
                  : t('ui.tweaks.helperOffline')}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">{t('pages.tweaks.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!status?.elevated && (
            <Button
              size="sm"
              variant="secondary"
              loading={elevating}
              onClick={() => void handleElevate()}
            >
              <Shield className="h-3.5 w-3.5 text-kx-accent" />
              {t('ui.tweaks.elevateHelper')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={busyId !== null}
            onClick={() => void handlePickImportPreset()}
          >
            <Upload className="h-3.5 w-3.5" />
            {t('ui.tweaks.importPreset')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busyId !== null}
            onClick={() => void handleExportPreset()}
          >
            <Download className="h-3.5 w-3.5" />
            {t('ui.tweaks.exportPreset')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={backedUpCount === 0 || busyId !== null}
            onClick={() => void handleRevertLast()}
          >
            <Undo2 className="h-3.5 w-3.5" />
            {t('ui.tweaks.revertLast')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={creatingRestorePoint || busyId !== null}
            onClick={() => void handleCreateRestorePoint()}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            {creatingRestorePoint ? 'Creazione...' : 'Punto di ripristino'}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={backedUpCount === 0 || busyId !== null}
            onClick={() => setRestoreConfirmOpen(true)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('pages.tweaks.restoreAll')} ({backedUpCount})
          </Button>
          {category !== 'all' && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busyId !== null}
              onClick={() => void handleRestoreCategory(category)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ripristina {category}
            </Button>
          )}
          <Button
            size="sm"
            disabled={pendingRecommended.length === 0 || busyId !== null}
            onClick={() => setReviewOpen(true)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t('pages.tweaks.applyRecommended')} ({pendingRecommended.length})
          </Button>
        </div>
      </StaggerItem>

      {/* Reboot required banner */}
      <AnimatePresence>
        {status?.rebootRequired && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center justify-between gap-3 rounded-kx border border-kx-warning/35 bg-kx-warning-muted px-4 py-2.5 text-xs text-kx-warning"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{t('ui.common.rebootBanner')}</span>
            </div>
            <Badge variant="warning">{t('ui.common.rebootRequired')}</Badge>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mode Switcher & Filters */}
      <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'presets', label: `${t('ui.tweaks.presetsTab')} (${BUILTIN_PRESETS.length})` },
              { value: 'tweaks', label: `${t('ui.tweaks.allTweaksTab')} (${tweaks.length || 100})` },
              { value: 'debloat', label: 'Debloat & Install' },
            ]}
          />

          {viewMode === 'presets' ? (
            <Tabs
              value={presetFilter}
              onChange={setPresetFilter}
              options={[
                { value: 'all', label: t('ui.common.all') },
                { value: 'game', label: `${t('ui.tweaks.gamesFilter')} (6)` },
                { value: 'gpu', label: `${t('ui.tweaks.gpuFilter')} (3)` },
              ]}
            />
          ) : viewMode === 'tweaks' ? (
            <>
              <Tabs
                value={category}
                onChange={setCategory}
                options={[
                  { value: 'all', label: t('ui.common.all') },
                  { value: 'performance', label: t('ui.common.performance') },
                  { value: 'network', label: t('ui.common.network') },
                  { value: 'privacy', label: t('ui.common.privacy') },
                ]}
              />
              <Tabs
                value={risk}
                onChange={setRisk}
                options={[
                  { value: 'all', label: t('ui.common.anyRisk') },
                  { value: 'safe', label: t('ui.common.safe') },
                  { value: 'moderate', label: t('ui.common.moderate') },
                  { value: 'advanced', label: t('ui.common.advanced') },
                ]}
              />
            </>
          ) : null}
        </div>

        {viewMode === 'tweaks' && (
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kx-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ui.tweaks.searchPlaceholder')}
              className="h-9 w-full rounded-kx border border-kx-border bg-kx-surface pl-8 pr-3 text-xs text-kx-text placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
            />
          </div>
        )}
      </StaggerItem>

      {viewMode === 'debloat' ? (
        <DebloatPanel />
      ) : viewMode === 'presets' ? (
        <div className="space-y-4">
          {/* Combined Multi-Game + GPU Summary Bar */}
          <Card
            padding="md"
            active={selectedPresetIds.length > 0}
            className="border-kx-border-strong bg-kx-surface"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-kx-text">
                    {selectedPresetIds.length === 0
                      ? t('ui.tweaks.selectGamesPrompt')
                      : `${t('ui.tweaks.combinedProfile')} (${combinedPlan.selectedPresets.length})`}
                  </span>
                  {selectedPresetIds.length > 0 && (
                    <Badge
                      variant={combinedPlan.fiveMSafeMode ? 'success' : 'accent'}
                      dot
                      pulse={combinedPlan.fiveMSafeMode}
                    >
                      {combinedPlan.fiveMSafeMode
                        ? t('ui.tweaks.fiveMSafeMode')
                        : t('ui.tweaks.fullPerfMode')}
                    </Badge>
                  )}
                </div>

                {selectedPresetIds.length === 0 ? (
                  <p className="text-[11px] text-kx-muted">{t('ui.tweaks.selectGamesHint')}</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {combinedPlan.selectedPresets.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 rounded border border-kx-border bg-kx-bg px-2 py-0.5 text-[11px] text-kx-text"
                      >
                        {p.name}
                        <button
                          type="button"
                          onClick={() => togglePresetSelection(p)}
                          className="text-kx-muted hover:text-kx-text"
                          aria-label={`Remove ${p.name}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <span className="tabular-nums-mono text-[11px] text-kx-muted">
                      · {combinedPlan.tweakIds.length} {t('ui.tweaks.uniqueTweaks')}
                      {combinedPlan.heldBackIds.length > 0
                        ? ` (${combinedPlan.heldBackIds.length} ${t('ui.tweaks.heldBackNote')})`
                        : ''}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedPresetIds.length > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busyId !== null}
                    onClick={() => setSelectedPresetIds([])}
                  >
                    {t('ui.common.clear')}
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={selectedPresetIds.length === 0 || busyId !== null}
                  loading={busyId === '__combined__'}
                  onClick={() => setCombinedReviewOpen(true)}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  {t('ui.tweaks.reviewAndApply')} ({combinedPlan.tweakIds.length})
                </Button>
              </div>
            </div>
          </Card>

          {/* Live FiveM PC-Check Guard Panel (auto-shown when FiveM is selected) */}
          <AnimatePresence>
            {combinedPlan.fiveMSafeMode && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <Card
                  padding="md"
                  className={
                    fiveMReport?.ready
                      ? 'border-kx-success/35 bg-kx-success-muted/40'
                      : 'border-kx-warning/40 bg-kx-warning-muted/40'
                  }
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {fiveMReport?.ready ? (
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-kx-success" />
                      ) : (
                        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-kx-warning" />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xs font-semibold text-kx-text">
                            {t('ui.tweaks.pcCheckGuardTitle')}
                          </h3>
                          <Badge
                            variant={fiveMReport?.ready ? 'success' : 'warning'}
                            dot
                            pulse={!fiveMReport?.ready}
                          >
                            {checkingFiveM
                              ? t('ui.tweaks.pcCheckChecking')
                              : fiveMReport?.ready
                                ? t('ui.tweaks.pcCheckReady')
                                : `${fiveMReport?.unhealthyCount ?? 0} ${t('ui.tweaks.pcCheckNeedsAttention')}`}
                          </Badge>
                          {fiveMReport && (
                            <Badge variant={fiveMReport.defenderHealthy ? 'success' : 'danger'}>
                              {fiveMReport.defenderHealthy
                                ? t('ui.tweaks.defenderActive')
                                : t('ui.tweaks.defenderDisabled')}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-kx-muted">
                          {t('ui.tweaks.pcCheckDesc')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={checkingFiveM}
                        onClick={() => void runFiveMPcCheck()}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {t('ui.tweaks.recheck')}
                      </Button>
                      {fiveMReport && !fiveMReport.ready && (
                        <Button
                          size="sm"
                          variant="primary"
                          loading={repairingFiveM}
                          onClick={() => void handleRepairFiveMServices()}
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          {t('ui.tweaks.restoreServices')}
                        </Button>
                      )}
                    </div>
                  </div>

                  {fiveMReport && fiveMReport.services.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                      {fiveMReport.services.map((svc) => (
                        <div
                          key={svc.name}
                          className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-[11px] ${
                            svc.healthy
                              ? 'border-kx-border bg-kx-bg/70 text-kx-text'
                              : 'border-kx-danger/45 bg-kx-danger-muted/60 text-kx-danger'
                          }`}
                        >
                          <span className="truncate font-mono font-medium">{svc.name}</span>
                          <span className="shrink-0 text-[10px] opacity-85">
                            {svc.healthy ? svc.status : `${svc.status} (${svc.startType})`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Selectable Preset Cards Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePresets.map((preset) => {
              const isSelected = selectedPresetIds.includes(preset.id);
              const activeIds = combinedPlan.fiveMSafeMode
                ? preset.safeTweakIds
                : preset.fullTweakIds;
              const appliedCount = activeIds.filter((id) => tweakById.get(id)?.applied).length;
              const totalCount = activeIds.length;
              const allApplied = totalCount > 0 && appliedCount === totalCount;
              const pct = totalCount > 0 ? Math.round((appliedCount / totalCount) * 100) : 0;

              return (
                <Card
                  key={preset.id}
                  interactive
                  active={isSelected}
                  padding="none"
                  onClick={() => togglePresetSelection(preset)}
                  className="group flex cursor-pointer flex-col overflow-hidden select-none"
                >
                  <div className="relative h-36 w-full overflow-hidden border-b border-kx-border bg-kx-bg">
                    <img
                      src={preset.image}
                      alt={preset.name}
                      className={`h-full w-full object-cover ${preset.imagePosition ?? 'object-center'} transition-transform duration-300 group-hover:scale-[1.03]`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-kx-surface via-kx-surface/35 to-black/20" />

                    <div className="absolute left-3 top-3 flex items-center gap-1.5">
                      <Badge variant={preset.kind === 'game' ? 'accent' : 'neutral'}>
                        {preset.kind === 'game' ? (
                          <Gamepad2 className="mr-1 h-3 w-3" />
                        ) : (
                          <Cpu className="mr-1 h-3 w-3" />
                        )}
                        {preset.badge}
                      </Badge>
                      {allApplied && (
                        <Badge variant="success" dot>
                          {t('ui.common.applied')}
                        </Badge>
                      )}
                    </div>

                    {/* Multi-select indicator */}
                    <div
                      className={`absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-kx-accent bg-kx-accent text-white shadow-sm'
                          : 'border-white/35 bg-black/55 text-transparent backdrop-blur-sm group-hover:border-white/70'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </div>

                    <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2">
                      <h3 className="text-base font-semibold tracking-tight text-white drop-shadow-sm">
                        {preset.name}
                      </h3>
                      <span className="tabular-nums-mono rounded bg-black/60 px-2 py-0.5 text-[11px] text-kx-text backdrop-blur-sm">
                        {appliedCount}/{totalCount}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <p className="text-xs leading-relaxed text-kx-muted">{preset.subtitle}</p>

                    <div className="mt-4 space-y-3">
                      <div className="h-1 w-full overflow-hidden rounded-full bg-kx-border">
                        <div
                          className="h-full rounded-full bg-kx-accent transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-kx-muted">
                          <Layers className="h-3.5 w-3.5" />
                          {totalCount}{' '}
                          {combinedPlan.fiveMSafeMode
                            ? t('ui.tweaks.safeTweaksLabel')
                            : t('ui.tweaks.fullTweaksLabel')}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            isSelected ? 'text-kx-accent' : 'text-kx-muted'
                          }`}
                        >
                          {isSelected ? t('ui.common.selected') : t('ui.common.clickToSelect')}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} padding="md">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-5 w-3/4" />
              <Skeleton className="mt-2 h-10 w-full" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <Card key={item.id} interactive active={item.applied} padding="md">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-kx-muted">
                      {item.category}
                    </span>
                    <Badge
                      variant={
                        item.risk === 'safe'
                          ? 'success'
                          : item.risk === 'moderate'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {item.risk}
                    </Badge>
                    {item.recommended && <Badge variant="accent">{t('ui.common.recommended')}</Badge>}
                    {item.requiresReboot && <Badge variant="neutral">{t('ui.common.reboot')}</Badge>}
                  </div>

                  <h3 className="mt-2 text-sm font-semibold text-kx-text">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-kx-muted">{item.description}</p>

                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setInfoTweak(item)}
                      className="inline-flex items-center gap-1 text-[11px] text-kx-muted transition-colors hover:text-kx-text"
                    >
                      <Info className="h-3.5 w-3.5" />
                      Inspect keys ({item.steps.length})
                    </button>
                    {item.hasBackup && (
                      <span className="text-[11px] text-kx-success">{t('ui.common.backupSaved')}</span>
                    )}
                  </div>
                </div>

                <Toggle
                  checked={item.applied}
                  disabled={!item.supported || busyId !== null}
                  onChange={(checked) => void handleToggle(item, checked)}
                  label={item.title}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Combined Multi-Game + GPU Profile Review Modal */}
      <Modal
        open={combinedReviewOpen}
        onClose={() => setCombinedReviewOpen(false)}
        maxWidthClass="max-w-xl"
        title={
          combinedPlan.fiveMSafeMode
            ? 'Review FiveM Safe Combined Profile'
            : 'Review Full Performance Combined Profile'
        }
        description={
          combinedPlan.fiveMSafeMode
            ? 'FiveM is included in your selection: only 100% safe tweaks will be applied. Zero protected Windows services or Defender keys are modified.'
            : 'Full competitive latency & FPS tweaks unlocked (Defender and Vanguard HVCI remain untouched). Every change is backed up via DPAPI.'
        }
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCombinedReviewOpen(false)}>
              {t('ui.common.cancel')}
            </Button>
            <Button
              size="sm"
              disabled={busyId !== null || combinedPlan.tweakIds.length === 0}
              onClick={() => void handleApplyCombinedProfile()}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {(() => {
                const pending = combinedTweaks.filter((i) => !i.applied && i.supported).length;
                return pending > 0
                  ? `Confirm & Apply (${pending} pending)`
                  : `Re-apply Profile (${combinedPlan.tweakIds.length})`;
              })()}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {combinedPlan.selectedPresets.map((p) => (
              <Badge key={p.id} variant={p.kind === 'game' ? 'accent' : 'neutral'}>
                {p.name}
              </Badge>
            ))}
            <Badge variant={combinedPlan.fiveMSafeMode ? 'success' : 'accent'}>
              {combinedPlan.fiveMSafeMode ? 'Safe Mode Only' : 'Full Performance'}
            </Badge>
          </div>

          {heldBackTweaks.length > 0 && (
            <div className="rounded-kx border border-kx-success/30 bg-kx-success-muted/40 px-3 py-2 text-[11px] text-kx-success">
              <strong>FiveM Safe Guard:</strong> {heldBackTweaks.length} moderate/advanced
              tweak(s) from other selected presets were automatically held back (
              {heldBackTweaks.map((item) => item.title).slice(0, 3).join(', ')}
              {heldBackTweaks.length > 3 ? ` +${heldBackTweaks.length - 3} more` : ''}).
            </div>
          )}

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {combinedTweaks.map((item) => (
              <div
                key={item.id}
                className="rounded-kx border border-kx-border bg-kx-bg/70 px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {item.applied && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-kx-success" />
                    )}
                    <span className="truncate text-xs font-medium text-kx-text">{item.title}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.applied && <Badge variant="success">{t('ui.common.applied')}</Badge>}
                    <Badge
                      variant={
                        item.risk === 'safe'
                          ? 'success'
                          : item.risk === 'moderate'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {item.risk}
                    </Badge>
                  </div>
                </div>
                <div className="mt-1 space-y-0.5 font-mono text-[10px] text-kx-muted">
                  {item.steps.slice(0, 2).map((s, i) => (
                    <div key={i} className="truncate">
                      {formatStepTarget(s)}
                    </div>
                  ))}
                  {item.steps.length > 2 && (
                    <div className="text-kx-subtle">+{item.steps.length - 2} more step(s)</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Review Modal for Apply Recommended */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        maxWidthClass="max-w-xl"
        title="Review Recommended Tweaks"
        description="A Windows System Restore point and encrypted backup of previous values will be created automatically before applying."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setReviewOpen(false)}>
              {t('ui.common.cancel')}
            </Button>
            <Button size="sm" onClick={() => void handleApplyRecommended()}>
              Confirm & Apply ({pendingRecommended.length})
            </Button>
          </>
        }
      >
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {pendingRecommended.map((item) => (
            <div
              key={item.id}
              className="rounded-kx border border-kx-border bg-kx-bg/70 px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-kx-text">{item.title}</span>
                <Badge variant={item.risk === 'safe' ? 'success' : 'warning'}>{item.risk}</Badge>
              </div>
              <div className="mt-1.5 space-y-0.5 font-mono text-[10px] text-kx-muted">
                {item.steps.map((s, i) => (
                  <div key={i} className="truncate">
                    {formatStepTarget(s)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Restore All Confirmation Modal */}
      <Modal
        open={Boolean(importedPreset)}
        onClose={() => setImportedPreset(null)}
        title={importedPreset ? `Import Preset — ${importedPreset.name}` : 'Import Preset'}
        description="Review every tweak included in this community preset before applying. Backups are created automatically."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setImportedPreset(null)}>
              {t('ui.common.cancel')}
            </Button>
            <Button size="sm" onClick={() => void handleApplyImportedPreset()}>
              Apply Preset ({importedPreset?.tweakIds.length ?? 0})
            </Button>
          </>
        }
      >
        <div className="max-h-60 space-y-1.5 overflow-y-auto font-mono text-xs">
          {(importedPreset?.tweakIds ?? []).map((id) => (
            <div key={id} className="rounded border border-kx-border bg-kx-bg px-3 py-1.5 text-kx-text">
              {id}
            </div>
          ))}
        </div>
      </Modal>

      <Modal
        open={restoreConfirmOpen}
        onClose={() => setRestoreConfirmOpen(false)}
        title="Restore all tweaks to default?"
        description="Krovex will revert every backed-up tweak to the exact registry, service, and power plan values recorded before optimization."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRestoreConfirmOpen(false)}>
              {t('ui.common.cancel')}
            </Button>
            <Button variant="danger" size="sm" onClick={() => void handleRestoreAll()}>
              Restore Defaults
            </Button>
          </>
        }
      >
        <div className="flex items-center gap-2.5 rounded-kx border border-kx-border bg-kx-bg px-3.5 py-3 text-xs text-kx-muted">
          <ShieldAlert className="h-4 w-4 shrink-0 text-kx-warning" />
          <span>{backedUpCount} tweak(s) will be reverted in reverse order.</span>
        </div>
      </Modal>

      {/* Per-Tweak Technical Info Drawer */}
      <AnimatePresence>
        {infoTweak && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInfoTweak(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-kx-border-strong bg-kx-surface shadow-kx-modal"
            >
              <div className="flex items-start justify-between border-b border-kx-border px-5 py-4">
                <div>
                  <span className="tabular-nums-mono text-[11px] text-kx-accent">
                    {infoTweak.id}
                  </span>
                  <h2 className="mt-0.5 text-base font-semibold text-kx-text">{infoTweak.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoTweak(null)}
                  className="rounded-md p-1 text-kx-muted hover:bg-kx-surface-hover hover:text-kx-text"
                  aria-label="Close drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
                <p className="leading-relaxed text-kx-text/90">{infoTweak.description}</p>

                {infoTweak.notes && (
                  <div className="rounded-kx border border-kx-warning/30 bg-kx-warning-muted p-3 text-kx-warning">
                    {infoTweak.notes}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 rounded-kx border border-kx-border bg-kx-bg p-3">
                  <div>
                    <span className="text-kx-muted">Risk level</span>
                    <p className="mt-0.5 font-medium capitalize text-kx-text">{infoTweak.risk}</p>
                  </div>
                  <div>
                    <span className="text-kx-muted">Min Windows Build</span>
                    <p className="tabular-nums-mono mt-0.5 text-kx-text">
                      {infoTweak.minWindowsBuild}
                    </p>
                  </div>
                  <div>
                    <span className="text-kx-muted">Reboot required</span>
                    <p className="mt-0.5 text-kx-text">
                      {infoTweak.requiresReboot ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <div>
                    <span className="text-kx-muted">Backup state</span>
                    <p className="mt-0.5 text-kx-text">
                      {infoTweak.hasBackup ? 'Saved (DPAPI)' : 'Not applied'}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-kx-muted">
                    Exact System Targets Modified
                  </h3>
                  <div className="space-y-2">
                    {infoTweak.steps.map((step, idx) => (
                      <div
                        key={idx}
                        className="rounded-kx border border-kx-border bg-kx-bg px-3 py-2.5 font-mono text-[11px] break-all text-kx-text"
                      >
                        {formatStepTarget(step)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </StaggerContainer>
  );
}
