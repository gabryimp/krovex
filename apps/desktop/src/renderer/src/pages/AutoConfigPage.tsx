import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cpu,
  Gauge,
  Globe,
  HardDrive,
  Laptop,
  Monitor,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  DnsBenchmarkEntry,
  GameEntry,
  HelperStatus,
  SystemSummary,
  TweakWithState,
} from '@krovex/shared';
import { BUILTIN_PRESETS } from '@/data/builtinPresets';
import { WIZARD_GAMES_STORAGE_KEY } from '@/components/onboarding/OnboardingModal';
import {
  AUTO_CONFIG_GAME_IDS,
  buildAutoConfigPlan,
  detectGamePresetIds,
  type AutoConfigGameId,
  type AutoConfigItem,
} from '@/lib/autoConfig';
import { cn } from '@/lib/cn';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Modal,
  Skeleton,
  StaggerContainer,
  StaggerItem,
  toast,
} from '@/components/ui';

export function AutoConfigPage() {
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<SystemSummary | null>(null);
  const [tweaks, setTweaks] = useState<TweakWithState[]>([]);
  const [games, setGames] = useState<GameEntry[]>([]);
  const [status, setStatus] = useState<HelperStatus | null>(null);
  const [detectedGames, setDetectedGames] = useState<AutoConfigGameId[]>([]);
  const [selectedGames, setSelectedGames] = useState<AutoConfigGameId[]>([]);
  const [dnsResults, setDnsResults] = useState<DnsBenchmarkEntry[] | null>(null);
  const [dnsRunning, setDnsRunning] = useState(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [applyToGames, setApplyToGames] = useState(true);
  const [applying, setApplying] = useState(false);
  const [elevating, setElevating] = useState(false);

  const analyze = useCallback(async (resetGames: boolean) => {
    if (!window.krovex) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [sum, list, gameList, st] = await Promise.all([
        window.krovex.telemetry.getSummary(),
        window.krovex.tweaks.list().catch(() => [] as TweakWithState[]),
        window.krovex.games.list().catch(() => [] as GameEntry[]),
        window.krovex.tweaks.getStatus().catch(() => null),
      ]);
      setSummary(sum);
      setTweaks(list);
      setGames(gameList);
      setStatus(st);
      const detected = detectGamePresetIds(gameList);
      setDetectedGames(detected);
      if (resetGames) {
        let wizardGames: AutoConfigGameId[] = [];
        try {
          const raw = localStorage.getItem(WIZARD_GAMES_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as unknown;
            if (Array.isArray(parsed)) {
              wizardGames = parsed.filter((id): id is AutoConfigGameId =>
                AUTO_CONFIG_GAME_IDS.includes(id as AutoConfigGameId)
              );
            }
          }
        } catch {
          // ignore storage errors
        }
        const merged = Array.from(new Set([...detected, ...wizardGames]));
        setSelectedGames(merged);
      }
    } catch {
      toast('Krovex Helper', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void analyze(true);
  }, [analyze]);

  const plan = useMemo(() => {
    if (!summary || tweaks.length === 0) return null;
    return buildAutoConfigPlan({ summary, tweaks, selectedGames, dnsResults });
  }, [summary, tweaks, selectedGames, dnsResults]);

  const toggleGame = (id: AutoConfigGameId) => {
    setSelectedGames((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));
  };

  const runDnsBenchmark = async () => {
    if (!window.krovex) return;
    setDnsRunning(true);
    try {
      setDnsResults(await window.krovex.network.benchmarkDns());
    } catch {
      toast(t('autoconfig.dnsNotRun'), 'warning');
    } finally {
      setDnsRunning(false);
    }
  };

  const handleElevate = async () => {
    if (!window.krovex) return;
    setElevating(true);
    try {
      const st = await window.krovex.tweaks.requestElevation();
      setStatus(st);
    } finally {
      setElevating(false);
    }
  };

  const matchedGameEntries = useMemo(() => {
    const selected = new Set(selectedGames);
    return games.filter((g) => detectGamePresetIds([g]).some((id) => selected.has(id)));
  }, [games, selectedGames]);

  const handleApply = async () => {
    if (!window.krovex || !plan) return;
    setReviewOpen(false);
    setApplying(true);
    try {
      let okCount = 0;
      if (plan.toApply.length > 0) {
        const results = await window.krovex.presets.applyList(plan.toApply);
        okCount = results.filter((r) => r.ok).length;
        if (okCount < plan.toApply.length) {
          toast(t('autoconfig.partialToast', { ok: okCount, total: plan.toApply.length }), 'warning');
        } else {
          toast(t('autoconfig.appliedToast', { ok: okCount }), 'success');
        }
      }
      if (applyToGames && matchedGameEntries.length > 0) {
        await Promise.all(
          matchedGameEntries.map((g) =>
            window.krovex.games
              .updateProfile(g.id, { ...g.profile, autoBoostPreset: plan.boostPreset })
              .catch(() => null)
          )
        );
      }
      if (plan.toApply.length === 0) {
        toast(t('autoconfig.nothingToApply'), 'success');
      }
      await analyze(false);
    } finally {
      setApplying(false);
    }
  };

  const reasonText = (item: AutoConfigItem) => t(`autoconfig.reasons.${item.reason}`);

  if (loading && !summary) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
        <p className="text-xs text-kx-muted">{t('autoconfig.analyzing')}</p>
      </div>
    );
  }

  const included = plan?.items.filter((i) => i.include) ?? [];
  const excluded = plan?.items.filter((i) => !i.include) ?? [];
  const pendingCount = plan?.toApply.length ?? 0;
  const appliedCount = included.length - pendingCount;
  const gpuPreset = plan?.gpuPresetId ? BUILTIN_PRESETS.find((p) => p.id === plan.gpuPresetId) : null;
  const dnsWinner = plan?.dnsName ?? null;

  const systemRows: Array<{ icon: typeof Cpu; label: string; value: string }> = summary
    ? [
        { icon: Cpu, label: t('autoconfig.cpu'), value: `${summary.cpuBrand} · ${summary.cpuPhysicalCores}C/${summary.cpuCores}T` },
        { icon: Monitor, label: t('autoconfig.gpu'), value: summary.gpuModel },
        { icon: HardDrive, label: t('autoconfig.ram'), value: `${summary.ramTotalGb} GB` },
        {
          icon: Gauge,
          label: t('autoconfig.windows'),
          value: `${summary.osDistro} · build ${summary.osBuildNumber || summary.osBuild || '?'}`,
        },
        {
          icon: Wifi,
          label: t('autoconfig.network'),
          value:
            summary.networkType === 'wired'
              ? t('autoconfig.wired')
              : summary.networkType === 'wireless'
                ? t('autoconfig.wireless')
                : t('autoconfig.unknown'),
        },
        {
          icon: summary.isLaptop ? Laptop : MonitorSmartphone,
          label: t('autoconfig.formFactor'),
          value: summary.isLaptop ? t('autoconfig.laptop') : t('autoconfig.desktop'),
        },
      ]
    : [];

  return (
    <StaggerContainer className="space-y-5">
      {/* Header */}
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-kx-accent" />
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">{t('autoconfig.title')}</h1>
            <Badge variant="accent">AI</Badge>
          </div>
          <p className="mt-1 max-w-2xl text-xs text-kx-muted">{t('autoconfig.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {status && !status.elevated && (
            <Button size="sm" variant="secondary" loading={elevating} onClick={handleElevate}>
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('ui.tweaks.elevateHelper')}
            </Button>
          )}
          <Button size="sm" variant="secondary" loading={loading} onClick={() => void analyze(false)}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('autoconfig.reanalyze')}
          </Button>
        </div>
      </StaggerItem>

      <StaggerItem className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* System */}
        <Card className="relative overflow-hidden lg:col-span-1">
          {loading && (
            <div
              aria-hidden="true"
              className="kx-scanline pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-kx-accent/15 to-transparent"
            />
          )}
          <CardHeader className="mb-3">
            <CardTitle>{t('autoconfig.yourSystem')}</CardTitle>
          </CardHeader>
          <ul className="space-y-2.5">
            {systemRows.map((row) => (
              <li key={row.label} className="flex items-start gap-2.5 text-xs">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-kx-border-strong/70 bg-kx-bg text-kx-accent">
                  <row.icon className="h-3 w-3" />
                </span>
                <div className="min-w-0">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-kx-muted">
                    {row.label}
                  </div>
                  <div className="truncate font-mono text-kx-text" title={row.value}>
                    {row.value}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {/* Games + DNS */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader className="mb-3">
              <div>
                <CardTitle>{t('autoconfig.games')}</CardTitle>
                <CardDescription>
                  {detectedGames.length > 0 ? t('autoconfig.gamesHint') : t('autoconfig.noGamesDetected')}
                </CardDescription>
              </div>
            </CardHeader>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {AUTO_CONFIG_GAME_IDS.map((id) => {
                const preset = BUILTIN_PRESETS.find((p) => p.id === id);
                if (!preset) return null;
                const active = selectedGames.includes(id);
                const detected = detectedGames.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleGame(id)}
                    aria-pressed={active}
                    className={cn(
                      'group relative overflow-hidden rounded-kx border text-left transition-all duration-150',
                      active
                        ? 'border-kx-accent shadow-kx-accent-sm'
                        : 'border-kx-border opacity-60 hover:opacity-100 hover:border-kx-border-strong'
                    )}
                  >
                    <img
                      src={preset.image}
                      alt=""
                      className={cn('h-20 w-full object-cover', preset.imagePosition)}
                      draggable={false}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <div className="absolute bottom-1.5 left-2 right-2 text-[11px] font-semibold leading-tight text-white">
                      {preset.name}
                    </div>
                    {active && (
                      <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded bg-kx-accent">
                        <Check className="h-3 w-3 text-white" />
                      </span>
                    )}
                    {detected && (
                      <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-kx-success">
                        {t('autoconfig.detected')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card padding="sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 text-kx-muted" />
                <div>
                  <div className="text-sm font-medium text-kx-text">{t('autoconfig.dnsTitle')}</div>
                  <div className="text-xs text-kx-muted">
                    {dnsWinner ? t('autoconfig.dnsWinner', { name: dnsWinner }) : t('autoconfig.dnsHint')}
                  </div>
                </div>
              </div>
              <Button size="sm" variant="secondary" loading={dnsRunning} onClick={runDnsBenchmark}>
                <Zap className="h-3.5 w-3.5" />
                {t('autoconfig.runDns')}
              </Button>
            </div>
          </Card>
        </div>
      </StaggerItem>

      {/* Plan */}
      {plan && (
        <StaggerItem>
          <Card>
            <CardHeader className="mb-4 flex-wrap">
              <div>
                <CardTitle>{t('autoconfig.planTitle')}</CardTitle>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {plan.fiveMSafeMode ? (
                    <Badge variant="success" dot>
                      {t('autoconfig.fiveMSafeOn')}
                    </Badge>
                  ) : plan.competitive ? (
                    <Badge variant="accent" dot>
                      {t('autoconfig.competitiveOn')}
                    </Badge>
                  ) : (
                    <Badge variant="neutral" dot>
                      {t('autoconfig.balancedOn')}
                    </Badge>
                  )}
                  <Badge variant="neutral">
                    {t('autoconfig.boostRecommended')}: {t(`autoconfig.boostPresets.${plan.boostPreset}`)}
                  </Badge>
                  {gpuPreset && (
                    <Badge variant="neutral">
                      {t('autoconfig.gpuDetected')}: {gpuPreset.name}
                    </Badge>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wide text-kx-muted">{t('autoconfig.coverage')}</div>
                  <div className="font-mono text-sm text-kx-text">
                    {plan.scoreBefore}% <span className="text-kx-muted">→</span>{' '}
                    <span className="text-kx-success">{plan.scoreAfter}%</span>
                  </div>
                </div>
                <Button loading={applying} disabled={included.length === 0} onClick={() => setReviewOpen(true)}>
                  <Sparkles className="h-4 w-4" />
                  {t('autoconfig.applyProfile', { count: pendingCount })}
                </Button>
              </div>
            </CardHeader>

            <div className="mb-3 grid grid-cols-3 gap-2.5 text-center">
              <Stat label={t('autoconfig.toApply')} value={pendingCount} tone="accent" />
              <Stat label={t('autoconfig.alreadyApplied')} value={appliedCount} tone="success" />
              <Stat label={t('autoconfig.excluded')} value={excluded.length} tone="muted" />
            </div>

            <ul className="divide-y divide-kx-border rounded-kx border border-kx-border">
              {included.map((item) => (
                <PlanRow key={item.tweakId} item={item} reason={reasonText(item)} t={t} />
              ))}
            </ul>

            {excluded.length > 0 && (
              <div className="mt-3">
                <Button size="sm" variant="ghost" onClick={() => setShowExcluded((v) => !v)}>
                  {showExcluded
                    ? t('autoconfig.hideExcluded')
                    : t('autoconfig.showExcluded', { count: excluded.length })}
                </Button>
                {showExcluded && (
                  <ul className="mt-2 divide-y divide-kx-border rounded-kx border border-kx-border opacity-80">
                    {excluded.map((item) => (
                      <PlanRow key={item.tweakId} item={item} reason={reasonText(item)} t={t} />
                    ))}
                  </ul>
                )}
              </div>
            )}

            <p className="mt-4 flex items-start gap-2 text-[11px] text-kx-muted">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kx-success" />
              {t('autoconfig.safetyNote')}
            </p>
          </Card>
        </StaggerItem>
      )}

      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title={t('autoconfig.reviewTitle')}
        description={t('autoconfig.reviewDesc')}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setReviewOpen(false)}>
              {t('ui.common.cancel')}
            </Button>
            <Button size="sm" onClick={handleApply}>
              <Check className="h-3.5 w-3.5" />
              {t('ui.common.confirmAndApply')}
            </Button>
          </>
        }
      >
        {plan && (
          <div className="space-y-3 text-xs">
            {pendingCount === 0 ? (
              <p className="text-kx-success">{t('autoconfig.nothingToApply')}</p>
            ) : (
              <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {plan.items
                  .filter((i) => plan.toApply.includes(i.tweakId))
                  .map((i) => (
                    <li key={i.tweakId} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-kx-success" />
                      <span className="text-kx-text">{i.title}</span>
                      {i.requiresReboot && (
                        <Badge variant="warning" className="ml-auto">
                          {t('ui.common.reboot')}
                        </Badge>
                      )}
                    </li>
                  ))}
              </ul>
            )}
            {plan.rebootNeeded && (
              <p className="flex items-start gap-2 text-kx-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t('autoconfig.rebootHint')}
              </p>
            )}
            <p className="text-kx-muted">{t('autoconfig.backupHint')}</p>
            {matchedGameEntries.length > 0 && (
              <label className="flex cursor-pointer items-center gap-2 text-kx-text">
                <input
                  type="checkbox"
                  checked={applyToGames}
                  onChange={(e) => setApplyToGames(e.target.checked)}
                  className="accent-[#FF4B2B]"
                />
                {t('autoconfig.applyGameProfiles')} ({t(`autoconfig.boostPresets.${plan.boostPreset}`)})
              </label>
            )}
          </div>
        )}
      </Modal>
    </StaggerContainer>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: 'accent' | 'success' | 'muted' }) {
  return (
    <div className="rounded-kx border border-kx-border bg-kx-bg/40 py-2.5">
      <div
        className={cn(
          'font-mono text-lg font-semibold',
          tone === 'accent' && 'text-kx-accent',
          tone === 'success' && 'text-kx-success',
          tone === 'muted' && 'text-kx-muted'
        )}
      >
        {value}
      </div>
      <div className="text-[11px] uppercase tracking-wide text-kx-muted">{label}</div>
    </div>
  );
}

function PlanRow({
  item,
  reason,
  t,
}: {
  item: AutoConfigItem;
  reason: string;
  t: (key: string) => string;
}) {
  return (
    <li className="flex items-start gap-3 px-3.5 py-2.5">
      <span
        className={cn(
          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded',
          item.include ? (item.alreadyApplied ? 'bg-kx-success/20' : 'bg-kx-accent/20') : 'bg-kx-surface-elevated'
        )}
      >
        {item.include ? (
          <Check className={cn('h-3 w-3', item.alreadyApplied ? 'text-kx-success' : 'text-kx-accent')} />
        ) : (
          <X className="h-3 w-3 text-kx-muted" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-kx-text">{item.title}</span>
          <Badge variant={item.risk === 'safe' ? 'success' : item.risk === 'moderate' ? 'warning' : 'danger'}>
            {t(`ui.common.${item.risk}`)}
          </Badge>
          {item.requiresReboot && item.include && !item.alreadyApplied && (
            <Badge variant="neutral">{t('ui.common.reboot')}</Badge>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-kx-muted">{reason}</p>
      </div>
    </li>
  );
}
