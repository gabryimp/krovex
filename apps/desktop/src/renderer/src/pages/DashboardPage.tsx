import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Camera,
  Cpu,
  HardDrive,
  ImageDown,
  MemoryStick,
  Monitor,
  Network,
  RotateCcw,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  AnimatedNumber,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressRing,
  Skeleton,
  Sparkline,
  StaggerContainer,
  StaggerItem,
  toast,
} from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { useTelemetryStore } from '@/store/useTelemetryStore';
import { exportBeforeAfterPng } from '@/lib/beforeAfterCanvas';
import { FpsBenchmarkCard } from '@/components/dashboard/FpsBenchmarkCard';

function formatDelta(
  before: number | null | undefined,
  after: number | null | undefined,
  unit: string,
  lowerIsBetter: boolean
): { text: string; tone: 'good' | 'bad' | 'neutral' } | null {
  if (before === null || before === undefined || after === null || after === undefined) {
    return null;
  }
  const diff = Number((after - before).toFixed(1));
  if (diff === 0) return { text: `0 ${unit}`, tone: 'neutral' };
  const sign = diff > 0 ? '+' : '';
  const improved = lowerIsBetter ? diff < 0 : diff > 0;
  return {
    text: `${sign}${diff} ${unit}`,
    tone: improved ? 'good' : 'bad',
  };
}

export function DashboardPage() {
  const { t } = useTranslation();
  const setActivePage = useAppStore((s) => s.setActivePage);
  const boostActive = useAppStore((s) => s.boostActive);
  const savedPingHost = useAppStore((s) => s.settings.pingHost);

  const summary = useTelemetryStore((s) => s.summary);
  const latest = useTelemetryStore((s) => s.latest);
  const pingHistory = useTelemetryStore((s) => s.pingHistory);
  const benchmarks = useTelemetryStore((s) => s.benchmarks);
  const setPingHost = useTelemetryStore((s) => s.setPingHost);
  const captureBenchmark = useTelemetryStore((s) => s.captureBenchmark);
  const clearBenchmarks = useTelemetryStore((s) => s.clearBenchmarks);

  const [hostInput, setHostInput] = useState(savedPingHost || '1.1.1.1');
  const [hostEditing, setHostEditing] = useState(false);

  const applyPingHost = async () => {
    const trimmed = hostInput.trim();
    if (!trimmed) return;
    try {
      await setPingHost(trimmed);
      setHostEditing(false);
      toast(`Ping target updated to ${trimmed}`, 'success');
    } catch {
      toast('Invalid host (use IP or hostname like 1.1.1.1)', 'danger');
    }
  };

  const handleCapture = async (slot: 'before' | 'after') => {
    const ok = await captureBenchmark(slot);
    if (!ok) {
      toast('Waiting for first live telemetry sample...', 'warning');
      return;
    }
    toast(
      slot === 'before' ? 'Baseline ("Before") snapshot saved' : '"After" snapshot saved',
      'success'
    );
  };

  const handleClearBenchmarks = async () => {
    await clearBenchmarks();
    toast('Snapshots cleared', 'info');
  };

  const score = latest?.healthScore ?? 0;
  const scoreColor =
    score >= 80 ? '#3DDC84' : score >= 60 ? '#FFB020' : '#FF4B2B';

  const coresToRender = latest?.cpuPerCore.slice(0, 16) ?? [];

  const pingDelta = formatDelta(benchmarks.before?.pingMs, benchmarks.after?.pingMs, 'ms', true);
  const cpuDelta = formatDelta(
    benchmarks.before?.cpuIdlePercent,
    benchmarks.after?.cpuIdlePercent,
    '%',
    true
  );
  const ramDelta = formatDelta(
    benchmarks.before?.ramUsedGb,
    benchmarks.after?.ramUsedGb,
    'GB',
    true
  );
  const procDelta = formatDelta(
    benchmarks.before?.processCount,
    benchmarks.after?.processCount,
    '',
    true
  );

  return (
    <StaggerContainer className="space-y-5">
      {/* Header + Quick Actions */}
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">
              {t('pages.dashboard.title')}
            </h1>
            <Badge variant={latest ? 'success' : 'neutral'} dot pulse={Boolean(latest)}>
              {latest ? t('extra.dash.live1s') : t('extra.dash.connecting')}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">{t('pages.dashboard.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="kx-shimmer-loop"
            onClick={() => setActivePage('autoconfig')}
            title={t('autoconfig.dashboardDesc')}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t('autoconfig.dashboardButton')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setActivePage('boost')}>
            <Zap className="h-3.5 w-3.5" />
            {t('pages.dashboard.runBoost')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setActivePage('cleaner')}>
            <Trash2 className="h-3.5 w-3.5" />
            {t('pages.dashboard.runCleaner')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setActivePage('network')}>
            <Network className="h-3.5 w-3.5" />
            {t('pages.dashboard.testNetwork')}
          </Button>
        </div>
      </StaggerItem>

      {/* Row 1: Real-time hardware metric cards */}
      <StaggerItem className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* CPU + per-core mini bars */}
        <Card interactive padding="sm">
          <div className="flex items-center justify-between text-xs text-kx-muted">
            <span>CPU</span>
            <Cpu className="h-3.5 w-3.5 text-kx-accent" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <div className="text-2xl font-semibold text-kx-text">
              {latest ? <AnimatedNumber value={latest.cpuTotal} suffix="%" /> : <Skeleton className="h-7 w-16" />}
            </div>
            <span className="tabular-nums-mono text-[11px] text-kx-muted">
              {latest ? `${latest.cpuSpeedGhz.toFixed(2)} GHz` : '--'}
              {latest?.cpuTempC !== null && latest?.cpuTempC !== undefined
                ? ` · ${latest.cpuTempC}°C`
                : ''}
            </span>
          </div>

          {/* Per-core mini bars */}
          <div className="mt-3 flex h-7 items-end gap-[3px]" aria-label="Per-core CPU load">
            {coresToRender.length > 0 ? (
              coresToRender.map((coreLoad, idx) => (
                <div
                  key={idx}
                  className="flex h-full flex-1 items-end overflow-hidden rounded-[2px] bg-kx-border/80"
                  title={`Core ${idx + 1}: ${coreLoad}%`}
                >
                  <motion.div
                    className={coreLoad > 80 ? 'w-full bg-kx-accent' : 'w-full bg-kx-accent/75'}
                    animate={{ height: `${Math.max(8, coreLoad)}%` }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              ))
            ) : (
              <Skeleton className="h-full w-full" />
            )}
          </div>
        </Card>

        {/* RAM */}
        <Card interactive padding="sm">
          <div className="flex items-center justify-between text-xs text-kx-muted">
            <span>RAM</span>
            <MemoryStick className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-kx-text">
            {latest ? (
              <AnimatedNumber value={latest.ramUsedGb} decimals={1} suffix=" GB" />
            ) : (
              <Skeleton className="h-7 w-24" />
            )}
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-kx-border">
            <motion.div
              className="h-full rounded-full bg-kx-text/85"
              animate={{ width: `${latest?.ramPercent ?? 0}%` }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <p className="tabular-nums-mono mt-2.5 text-[11px] text-kx-muted">
            {latest ? `of ${latest.ramTotalGb.toFixed(1)} GB (${latest.ramPercent}%)` : '--'}
          </p>
        </Card>

        {/* GPU */}
        <Card interactive padding="sm">
          <div className="flex items-center justify-between text-xs text-kx-muted">
            <span>GPU</span>
            <Activity className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <div className="text-2xl font-semibold text-kx-text">
              {latest ? (
                latest.gpuUsagePercent !== null ? (
                  <AnimatedNumber value={latest.gpuUsagePercent} suffix="%" />
                ) : (
                  <span className="tabular-nums-mono text-lg text-kx-muted">N/A</span>
                )
              ) : (
                <Skeleton className="h-7 w-16" />
              )}
            </div>
            {latest?.gpuTempC !== null && latest?.gpuTempC !== undefined && (
              <span className="tabular-nums-mono text-[11px] text-kx-muted">
                {latest.gpuTempC}°C
              </span>
            )}
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-kx-border">
            <motion.div
              className="h-full rounded-full bg-kx-success"
              animate={{ width: `${latest?.gpuUsagePercent ?? 0}%` }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <p className="tabular-nums-mono mt-2.5 truncate text-[11px] text-kx-muted">
            {latest && latest.gpuVramUsedMb !== null && latest.gpuVramTotalMb !== null
              ? `${(latest.gpuVramUsedMb / 1024).toFixed(1)} / ${(latest.gpuVramTotalMb / 1024).toFixed(1)} GB VRAM`
              : summary?.gpuModel ?? '--'}
          </p>
        </Card>

        {/* Disk + Network Up/Down */}
        <Card interactive padding="sm">
          <div className="flex items-center justify-between text-xs text-kx-muted">
            <span>{t('extra.dash.diskNetwork')}</span>
            <HardDrive className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <div className="text-2xl font-semibold text-kx-text">
              {latest ? (
                <AnimatedNumber value={latest.diskUsedPercent} suffix="%" />
              ) : (
                <Skeleton className="h-7 w-16" />
              )}
            </div>
            <span className="tabular-nums-mono text-[11px] text-kx-muted">
              {latest ? `${latest.diskFreeGb} GB free` : '--'}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-kx-border/80 pt-2 text-[11px] tabular-nums-mono">
            <span className="inline-flex items-center gap-1 text-kx-success">
              <ArrowDown className="h-3 w-3" />
              {latest ? `${latest.netDownMbps.toFixed(1)} Mbps` : '--'}
            </span>
            <span className="inline-flex items-center gap-1 text-kx-muted">
              <ArrowUp className="h-3 w-3" />
              {latest ? `${latest.netUpMbps.toFixed(1)} Mbps` : '--'}
            </span>
          </div>
        </Card>
      </StaggerItem>

      {/* Row 2: Health Score + Ping 60s Sparkline */}
      <StaggerItem className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="flex flex-col justify-between" active={boostActive}>
          <CardHeader className="mb-2">
            <div>
              <CardTitle>{t('pages.dashboard.healthScore')}</CardTitle>
              <CardDescription>{t('extra.dash.healthDesc')}</CardDescription>
            </div>
            <Badge variant={score >= 80 ? 'success' : score >= 60 ? 'warning' : 'danger'} dot>
              {score >= 80 ? 'Optimal' : score >= 60 ? 'Fair' : 'Needs tune'}
            </Badge>
          </CardHeader>

          <div className="flex items-center justify-center py-2">
            <ProgressRing
              value={score}
              size={128}
              strokeWidth={9}
              color={scoreColor}
              sublabel="Score"
            />
          </div>

          <div className="mt-3 space-y-1.5 border-t border-kx-border pt-3 text-xs">
            {(latest?.healthBreakdown ?? []).map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2">
                <span className="text-kx-muted">{item.label}</span>
                <div className="flex items-center gap-2">
                  <span className="max-w-[115px] truncate text-[11px] text-kx-subtle">
                    {item.detail}
                  </span>
                  <span
                    className={
                      item.status === 'good'
                        ? 'tabular-nums-mono font-medium text-kx-success'
                        : item.status === 'warn'
                          ? 'tabular-nums-mono font-medium text-kx-warning'
                          : 'tabular-nums-mono font-medium text-kx-danger'
                    }
                  >
                    {item.score}/{item.maxScore}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-2 flex flex-col justify-between">
          <CardHeader>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Latency ({latest?.pingHost ?? savedPingHost})</CardTitle>
                {!hostEditing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setHostInput(latest?.pingHost ?? savedPingHost);
                      setHostEditing(true);
                    }}
                    className="rounded border border-kx-border bg-kx-bg px-1.5 py-0.5 text-[10px] text-kx-muted hover:border-kx-border-strong hover:text-kx-text"
                  >{t('extra.dash.changeHost')}</button>
                ) : (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={hostInput}
                      onChange={(e) => setHostInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void applyPingHost();
                        if (e.key === 'Escape') setHostEditing(false);
                      }}
                      className="tabular-nums-mono h-6 w-32 rounded border border-kx-accent bg-kx-bg px-2 text-[11px] text-kx-text focus:outline-none"
                      autoFocus
                    />
                    <Button size="sm" className="h-6 px-2 text-[11px]" onClick={() => void applyPingHost()}>
                      Set
                    </Button>
                  </div>
                )}
              </div>
              <CardDescription>60-second rolling ICMP window · hover graph to inspect</CardDescription>
            </div>

            <div className="flex items-center gap-4 text-right">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-kx-muted">{t('extra.dash.ping')}</p>
                <p className="text-sm font-semibold text-kx-text">
                  {latest?.pingMs !== null && latest?.pingMs !== undefined ? (
                    <AnimatedNumber value={latest.pingMs} decimals={1} suffix=" ms" />
                  ) : (
                    <span className="tabular-nums-mono text-kx-danger">{t('extra.dash.timeout')}</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-kx-muted">{t('extra.dash.jitter')}</p>
                <p className="tabular-nums-mono text-sm font-semibold text-kx-success">
                  {latest ? `${latest.jitterMs.toFixed(1)} ms` : '--'}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-kx-muted">{t('extra.dash.loss')}</p>
                <p
                  className={
                    (latest?.packetLossPercent ?? 0) > 0
                      ? 'tabular-nums-mono text-sm font-semibold text-kx-danger'
                      : 'tabular-nums-mono text-sm font-semibold text-kx-text'
                  }
                >
                  {latest ? `${latest.packetLossPercent.toFixed(1)}%` : '--'}
                </p>
              </div>
            </div>
          </CardHeader>

          <div className="my-2 rounded-kx border border-kx-border bg-kx-bg/70 px-3 py-4">
            <Sparkline
              data={pingHistory}
              height={102}
              color={boostActive ? '#3DDC84' : '#FF4B2B'}
              unit="ms"
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-kx-muted">
            <span>Samples collected: {pingHistory.length} / 60</span>
            <span className="tabular-nums-mono">
              Active processes: {latest?.processCount ?? '--'}
            </span>
          </div>
        </Card>
      </StaggerItem>

      {/* Row 3: System Summary + Before / After Benchmark Snapshots */}
      <StaggerItem className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* System Summary */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('pages.dashboard.systemSummary')}</CardTitle>
              <CardDescription>{t('extra.dash.sysDesc')}</CardDescription>
            </div>
            <Monitor className="h-4 w-4 text-kx-muted" />
          </CardHeader>

          {summary ? (
            <dl className="divide-y divide-kx-border/60 text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-kx-muted">{t('extra.dash.os')}</dt>
                <dd className="tabular-nums-mono text-right text-kx-text">
                  {summary.osDistro} {summary.osBuild ? `(Build ${summary.osBuild})` : ''}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-kx-muted">{t('extra.dash.cpu')}</dt>
                <dd className="max-w-[65%] truncate text-right text-kx-text">
                  {summary.cpuBrand} ({summary.cpuPhysicalCores}C/{summary.cpuCores}T)
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-kx-muted">{t('extra.dash.gpu')}</dt>
                <dd className="max-w-[65%] truncate text-right text-kx-text">{summary.gpuModel}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-kx-muted">{t('extra.dash.ram')}</dt>
                <dd className="tabular-nums-mono text-right text-kx-text">
                  {summary.ramTotalGb.toFixed(1)} GB
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-kx-muted">{t('extra.dash.storage')}</dt>
                <dd className="tabular-nums-mono text-right text-kx-text">
                  {summary.diskType} · {summary.diskSizeGb} GB
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-kx-muted">{t('extra.dash.powerPlan')}</dt>
                <dd className="text-right font-medium text-kx-text">{summary.powerPlan}</dd>
              </div>
            </dl>
          ) : (
            <div className="space-y-2.5">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-5/6" />
              <Skeleton className="h-5 w-4/6" />
              <Skeleton className="h-5 w-3/4" />
            </div>
          )}
        </Card>

        {/* Before / After Panel */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('pages.dashboard.beforeAfter')}</CardTitle>
              <CardDescription>Capture real measurements before and after tweaks</CardDescription>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => void handleCapture('before')}>
                <Camera className="h-3 w-3" />
                Before
              </Button>
              <Button size="sm" onClick={() => void handleCapture('after')}>
                <Camera className="h-3 w-3" />
                After
              </Button>
              {(benchmarks.before || benchmarks.after) && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label="Export PNG card"
                    onClick={() => {
                      exportBeforeAfterPng(benchmarks, summary);
                      toast('Before/After PNG card exported', 'success');
                    }}
                  >
                    <ImageDown className="h-3.5 w-3.5" />
                    PNG
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Clear snapshots"
                    onClick={() => void handleClearBenchmarks()}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          </CardHeader>

          <div className="overflow-hidden rounded-kx border border-kx-border bg-kx-bg/50 text-xs">
            <div className="grid grid-cols-4 border-b border-kx-border px-3.5 py-2 text-[10px] font-medium uppercase tracking-wider text-kx-muted">
              <span>Metric</span>
              <span className="text-right">Before</span>
              <span className="text-right">After</span>
              <span className="text-right">Delta</span>
            </div>

            {[
              {
                label: 'Ping',
                before:
                  benchmarks.before?.pingMs !== null && benchmarks.before?.pingMs !== undefined
                    ? `${benchmarks.before.pingMs} ms`
                    : '--',
                after:
                  benchmarks.after?.pingMs !== null && benchmarks.after?.pingMs !== undefined
                    ? `${benchmarks.after.pingMs} ms`
                    : '--',
                delta: pingDelta,
              },
              {
                label: 'Idle CPU',
                before: benchmarks.before ? `${benchmarks.before.cpuIdlePercent}%` : '--',
                after: benchmarks.after ? `${benchmarks.after.cpuIdlePercent}%` : '--',
                delta: cpuDelta,
              },
              {
                label: 'RAM Used',
                before: benchmarks.before ? `${benchmarks.before.ramUsedGb} GB` : '--',
                after: benchmarks.after ? `${benchmarks.after.ramUsedGb} GB` : '--',
                delta: ramDelta,
              },
              {
                label: 'Processes',
                before: benchmarks.before ? `${benchmarks.before.processCount}` : '--',
                after: benchmarks.after ? `${benchmarks.after.processCount}` : '--',
                delta: procDelta,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-4 items-center border-b border-kx-border/60 px-3.5 py-2.5 last:border-b-0"
              >
                <span className="text-kx-muted">{row.label}</span>
                <span className="tabular-nums-mono text-right text-kx-text">{row.before}</span>
                <span className="tabular-nums-mono text-right text-kx-text">{row.after}</span>
                <span
                  className={
                    row.delta?.tone === 'good'
                      ? 'tabular-nums-mono text-right font-medium text-kx-success'
                      : row.delta?.tone === 'bad'
                        ? 'tabular-nums-mono text-right font-medium text-kx-danger'
                        : 'tabular-nums-mono text-right text-kx-subtle'
                  }
                >
                  {row.delta?.text ?? '--'}
                </span>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[11px] text-kx-subtle">
            Tip: capture &quot;Before&quot; at idle, apply your tweaks or Boost, then capture
            &quot;After&quot; to see real measured differences.
          </p>
        </Card>
      </StaggerItem>

      {/* Row 4: Simulated FPS / 1% Low / FT Score Before & After Benchmark */}
      <StaggerItem>
        <FpsBenchmarkCard />
      </StaggerItem>
    </StaggerContainer>
  );
}
