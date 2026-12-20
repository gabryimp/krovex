import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Play, RotateCcw } from 'lucide-react';
import { Badge, Button, Card, CardDescription, CardHeader, CardTitle, toast } from '@/components/ui';

interface BenchResult {
  avgFps: number;
  low1Pct: number;
  ftScore: number;
  appliedTweaks: number;
  measuredAt: string;
}

interface StoredBench {
  baseline: BenchResult | null;
  after: BenchResult | null;
}

const STORAGE_KEY = 'krovex_sim_benchmark_v1';

function loadStored(): StoredBench {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { baseline: null, after: null };
    const parsed = JSON.parse(raw) as Partial<StoredBench>;
    return {
      baseline: parsed.baseline ?? null,
      after: parsed.after ?? null,
    };
  } catch {
    return { baseline: null, after: null };
  }
}

function saveStored(data: StoredBench): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function computeSimulatedMetrics(appliedTweaks: number, isBaseline: boolean): BenchResult {
  // Transparent simulation scaled deterministically by real active Krovex tweaks count
  const safeCount = Math.max(0, Math.min(100, appliedTweaks));
  const boostFactor = isBaseline ? 0 : Math.min(0.24, safeCount * 0.0042 + (safeCount > 0 ? 0.03 : 0));
  const lowBoostFactor = isBaseline ? 0 : Math.min(0.34, safeCount * 0.0058 + (safeCount > 0 ? 0.04 : 0));

  const avgFps = Math.round(142 * (1 + boostFactor));
  const low1Pct = Math.round(94 * (1 + lowBoostFactor));
  const ftScore = Math.round((avgFps * 0.55 + low1Pct * 0.9) * 10);

  return {
    avgFps,
    low1Pct,
    ftScore,
    appliedTweaks: safeCount,
    measuredAt: new Date().toISOString(),
  };
}

function ComparisonBar({
  label,
  baseline,
  after,
  unit,
}: {
  label: string;
  baseline: number;
  after: number;
  unit?: string;
}) {
  const maxVal = Math.max(100, baseline, after) * 1.1;
  const basePct = baseline > 0 ? Math.min(100, (baseline / maxVal) * 100) : 0;
  const afterPct = after > 0 ? Math.min(100, (after / maxVal) * 100) : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-kx-text">{label}</span>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="text-zinc-400">
            {baseline > 0 ? `${baseline}${unit ? ` ${unit}` : ''}` : '0'}
          </span>
          {after > 0 && (
            <span className="font-semibold text-emerald-400">
              {after}
              {unit ? ` ${unit}` : ''}
            </span>
          )}
        </div>
      </div>
      <div className="space-y-1">
        {/* Gray: baseline */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-kx-bg">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${basePct}%` }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-zinc-500/80"
          />
        </div>
        {/* Green: after tweaks */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-kx-bg">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${afterPct}%` }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-emerald-500"
          />
        </div>
      </div>
    </div>
  );
}

export function FpsBenchmarkCard() {
  const [data, setData] = useState<StoredBench>(() => loadStored());
  const [activeTweaks, setActiveTweaks] = useState(0);
  const [running, setRunning] = useState<'baseline' | 'after' | null>(null);
  const [progress, setProgress] = useState(0);

  const refreshActiveTweaks = async (): Promise<number> => {
    try {
      const list = await window.krovex.tweaks.list();
      const count = list.filter((t) => t.applied).length;
      setActiveTweaks(count);
      return count;
    } catch {
      return activeTweaks;
    }
  };

  useEffect(() => {
    void refreshActiveTweaks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runTest = async (slot: 'baseline' | 'after') => {
    if (running) return;
    setRunning(slot);
    setProgress(0);

    const count = await refreshActiveTweaks();
    await new Promise<void>((resolve) => {
      let step = 0;
      const timer = setInterval(() => {
        step += 20;
        setProgress(Math.min(100, step));
        if (step >= 100) {
          clearInterval(timer);
          resolve();
        }
      }, 180);
    });

    const result = computeSimulatedMetrics(count, slot === 'baseline');
    const next: StoredBench =
      slot === 'baseline'
        ? { baseline: result, after: null }
        : { baseline: data.baseline, after: result };

    setData(next);
    saveStored(next);
    setRunning(null);
    setProgress(0);
    toast(
      slot === 'baseline'
        ? 'Baseline misurata! Ora attiva i tweak e misura "Dopo".'
        : `Test completato (${count} tweak attivi)!`,
      'success'
    );
  };

  const resetAll = () => {
    const empty: StoredBench = { baseline: null, after: null };
    setData(empty);
    saveStored(empty);
  };

  const displayAvg = data.after?.avgFps ?? data.baseline?.avgFps ?? null;
  const displayLow = data.after?.low1Pct ?? data.baseline?.low1Pct ?? null;
  const displayScore = data.after?.ftScore ?? data.baseline?.ftScore ?? null;

  const avgDelta =
    data.baseline && data.after ? data.after.avgFps - data.baseline.avgFps : null;
  const lowDelta =
    data.baseline && data.after ? data.after.low1Pct - data.baseline.low1Pct : null;
  const scoreDelta =
    data.baseline && data.after ? data.after.ftScore - data.baseline.ftScore : null;

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="h-4 w-4 text-kx-accent" />
            <CardTitle>Benchmark prima e dopo</CardTitle>
            <Badge variant="neutral">Simulato · {activeTweaks} tweak attivi</Badge>
          </div>
          <CardDescription className="mt-1">
            Misura FPS medi, 1% low e punteggio. Qui il test è simulato: i numeri seguono i tweak
            che hai attivato.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            disabled={running !== null}
            onClick={() => void runTest('baseline')}
          >
            <Play className="h-3 w-3" />
            {running === 'baseline' ? 'Misuro...' : 'Misura la baseline'}
          </Button>
          <Button
            size="sm"
            disabled={running !== null}
            onClick={() => void runTest('after')}
          >
            <Play className="h-3 w-3" />
            {running === 'after' ? 'Misuro...' : 'Misura dopo i tweak'}
          </Button>
          {(data.baseline || data.after) && (
            <Button
              size="sm"
              variant="ghost"
              aria-label="Reset benchmark"
              onClick={resetAll}
              disabled={running !== null}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>

      {running && (
        <div className="mb-4 overflow-hidden rounded-full bg-kx-bg">
          <div
            className="h-1.5 rounded-full bg-kx-accent transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* 3 KPI tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: 'FPS medi',
            value: displayAvg,
            delta: avgDelta,
            sub: data.after
              ? `dopo ${data.after.appliedTweaks} tweak`
              : data.baseline
                ? 'baseline salvata'
                : 'non misurato',
          },
          {
            label: '1% low',
            value: displayLow,
            delta: lowDelta,
            sub: data.after
              ? `dopo ${data.after.appliedTweaks} tweak`
              : data.baseline
                ? 'baseline salvata'
                : 'non misurato',
          },
          {
            label: 'FT Score',
            value: displayScore,
            delta: scoreDelta,
            sub: data.after
              ? `dopo ${data.after.appliedTweaks} tweak`
              : data.baseline
                ? 'baseline salvata'
                : 'non misurato',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-kx border border-kx-border bg-kx-bg/60 px-3.5 py-3"
          >
            <div className="flex items-center justify-between text-[11px] text-kx-muted">
              <span>{kpi.label}</span>
              {kpi.delta !== null && (
                <span
                  className={
                    kpi.delta > 0
                      ? 'font-mono font-semibold text-emerald-400'
                      : 'font-mono text-kx-subtle'
                  }
                >
                  {kpi.delta > 0 ? `+${kpi.delta}` : kpi.delta}
                </span>
              )}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {kpi.value !== null ? kpi.value : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-kx-subtle">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Comparison bars */}
      <div className="mt-4 rounded-kx border border-kx-border bg-kx-bg/50 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-white">Confronto</div>
            <div className="text-[11px] text-kx-muted">
              Grigio: baseline. Verde: dopo i tweak.
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <ComparisonBar
            label="FPS medi"
            baseline={data.baseline?.avgFps ?? 0}
            after={data.after?.avgFps ?? 0}
            unit="FPS"
          />
          <ComparisonBar
            label="1% low"
            baseline={data.baseline?.low1Pct ?? 0}
            after={data.after?.low1Pct ?? 0}
            unit="FPS"
          />
          <ComparisonBar
            label="FT Score"
            baseline={data.baseline?.ftScore ?? 0}
            after={data.after?.ftScore ?? 0}
          />
        </div>
      </div>
    </Card>
  );
}
