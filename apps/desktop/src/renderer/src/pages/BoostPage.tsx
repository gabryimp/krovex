import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { BoostPreset, BoostStatus, RunningAppCandidate } from '@krovex/shared';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressRing,
  StaggerContainer,
  StaggerItem,
  Tabs,
  toast,
} from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

const PRESET_NOTES: Record<BoostPreset, string> = {
  competitive: 'High Performance power plan + 1.0 ms timer resolution + DNS flush + selected app trim.',
  balanced: 'High Performance power plan + DNS flush while keeping default Windows timer.',
  streaming: 'High Performance + 1.0 ms timer resolution. OBS Studio and Discord are never closed.',
  laptop: 'Battery-safe: keeps current power plan, trims selected background apps and flushes DNS.',
};

export function BoostPage() {
  const { t } = useTranslation();
  const setBoostActive = useAppStore((s) => s.setBoostActive);

  const [preset, setPreset] = useState<BoostPreset>('competitive');
  const [status, setStatus] = useState<BoostStatus | null>(null);
  const [apps, setApps] = useState<RunningAppCandidate[]>([]);
  const [selectedApps, setSelectedApps] = useState<Set<string>>(new Set());
  const [running, setRunning] = useState(false);

  const refresh = useCallback(async () => {
    if (!window.krovex) return;
    const [st, closable] = await Promise.all([
      window.krovex.boost.getStatus().catch(() => null),
      window.krovex.boost.listClosableApps().catch(() => []),
    ]);
    if (st) {
      setStatus(st);
      setBoostActive(st.active);
      if (st.preset) setPreset(st.preset);
    }
    setApps(closable);
  }, [setBoostActive]);

  useEffect(() => {
    void refresh();
    if (!window.krovex) return;
    return window.krovex.boost.onStatusChange((st) => {
      setStatus(st);
      setBoostActive(st.active);
    });
  }, [refresh, setBoostActive]);

  const toggleApp = (procName: string) => {
    setSelectedApps((prev) => {
      const next = new Set(prev);
      if (next.has(procName)) next.delete(procName);
      else next.add(procName);
      return next;
    });
  };

  const handleToggleBoost = async () => {
    if (!window.krovex) return;
    setRunning(true);
    try {
      if (status?.active) {
        const next = await window.krovex.boost.stop();
        setStatus(next);
        setBoostActive(next.active);
        toast('Boost reverted — power plan and timer resolution restored', 'info');
      } else {
        const next = await window.krovex.boost.start({
          preset,
          closeApps: Array.from(selectedApps),
        });
        setStatus(next);
        setBoostActive(next.active);
        if (next.active) {
          toast(`Boost active (${preset})`, 'success');
        } else {
          toast('Could not activate Boost — check Krovex Helper status', 'danger');
        }
      }
      await refresh();
    } finally {
      setRunning(false);
    }
  };

  const isActive = Boolean(status?.active);
  const ringColor = isActive ? '#3DDC84' : '#FF4B2B';

  return (
    <StaggerContainer className="space-y-5">
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">
              {t('pages.boost.title')}
            </h1>
            <Badge variant={isActive ? 'success' : 'neutral'} dot pulse={isActive}>
              {isActive
                ? status?.activeGameName
                  ? `Active · ${status.activeGameName}`
                  : `Active · ${status?.preset}`
                : 'Standby'}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">{t('pages.boost.subtitle')}</p>
        </div>

        <Tabs
          value={preset}
          onChange={setPreset}
          options={[
            { value: 'competitive', label: 'Competitive' },
            { value: 'balanced', label: 'Balanced' },
            { value: 'streaming', label: 'Streaming' },
            { value: 'laptop', label: 'Laptop' },
          ]}
        />
      </StaggerItem>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Core Boost Trigger */}
        <StaggerItem className="lg:col-span-2">
          <Card active={isActive} className="py-10">
            <div className="flex flex-col items-center justify-center text-center">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-60 w-60 rounded-full blur-3xl transition-colors duration-500"
                  style={{
                    backgroundColor: isActive
                      ? 'rgba(61, 220, 132, 0.16)'
                      : 'rgb(var(--kx-accent-rgb) / 0.12)',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="kx-breathe-slower pointer-events-none absolute h-52 w-52 rounded-full border"
                  style={{
                    borderColor: isActive
                      ? 'rgba(61, 220, 132, 0.28)'
                      : 'rgb(var(--kx-accent-rgb) / 0.22)',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="kx-breathe-slow pointer-events-none absolute h-44 w-44 rounded-full border"
                  style={{
                    borderColor: isActive
                      ? 'rgba(61, 220, 132, 0.44)'
                      : 'rgb(var(--kx-accent-rgb) / 0.34)',
                  }}
                />

                <ProgressRing
                  value={running ? 60 : isActive ? 100 : 0}
                  size={156}
                  strokeWidth={10}
                  color={ringColor}
                  label={running ? '...' : isActive ? 'ON' : 'IDLE'}
                  sublabel={preset}
                />
              </div>

              <h2 className="mt-7 text-base font-semibold text-kx-text">
                {running
                  ? 'Executing Boost sequence...'
                  : isActive
                    ? t('pages.boost.active')
                    : t('pages.boost.ready')}
              </h2>
              <p className="mt-1.5 max-w-md text-xs text-kx-muted">{PRESET_NOTES[preset]}</p>

              <div className="mt-6">
                <Button
                  size="lg"
                  variant={isActive ? 'danger' : 'primary'}
                  loading={running}
                  onClick={() => void handleToggleBoost()}
                  className={isActive ? 'min-w-[190px]' : 'kx-shimmer-loop min-w-[190px]'}
                >
                  <Zap className="h-4 w-4" />
                  {isActive ? t('pages.boost.stopBtn') : t('pages.boost.startBtn')}
                </Button>
              </div>

              <AnimatePresence>
                {status && status.stepsLog.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="mt-7 w-full max-w-lg overflow-hidden rounded-kx border border-kx-border bg-kx-bg/80 p-3.5 text-left font-mono text-[11px]"
                  >
                    <div className="space-y-1.5">
                      {status.stepsLog.map((line, i) => (
                        <motion.div
                          key={`${i}-${line}`}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.16, delay: i * 0.04 }}
                          className="flex items-center gap-2 text-kx-text/90"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-kx-success" />
                          <span>{line}</span>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Card>
        </StaggerItem>

        {/* Whitelisted Background Apps Selector */}
        <StaggerItem>
          <Card className="flex h-full flex-col justify-between">
            <div>
              <CardHeader>
                <div>
                  <CardTitle>{t('extra.boostExtra.bgApps')}</CardTitle>
                  <CardDescription>{t('extra.boostExtra.bgAppsDesc')}</CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Refresh running apps"
                  onClick={() => void refresh()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </CardHeader>

              {apps.length === 0 ? (
                <div className="rounded-kx border border-kx-border bg-kx-bg/50 px-3.5 py-6 text-center text-xs text-kx-muted">{t('extra.boostExtra.noHeavyApps')}</div>
              ) : (
                <div className="space-y-1.5">
                  {apps.map((app) => {
                    const checked = selectedApps.has(app.processName);
                    const protectedInStream =
                      preset === 'streaming' &&
                      (app.processName.toLowerCase() === 'obs64' ||
                        app.processName.toLowerCase() === 'discord');
                    return (
                      <label
                        key={app.processName}
                        className="flex cursor-pointer items-center justify-between rounded-kx border border-kx-border bg-kx-bg/50 px-3 py-2.5 text-xs transition-colors hover:border-kx-border-strong"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked && !protectedInStream}
                            disabled={protectedInStream || isActive}
                            onChange={() => toggleApp(app.processName)}
                            className="h-3.5 w-3.5 accent-kx-accent"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-kx-text">{app.name}</p>
                            {protectedInStream && (
                              <p className="text-[10px] text-kx-success">{t('extra.boostExtra.protectedStreaming')}</p>
                            )}
                          </div>
                        </div>
                        <span className="tabular-nums-mono shrink-0 text-[11px] text-kx-muted">
                          {app.ramMb} MB
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-kx-border pt-3 text-[11px] text-kx-muted">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-kx-success" />
              <span>{t('extra.boostExtra.protectedSystem')}</span>
            </div>
          </Card>
        </StaggerItem>
      </div>
    </StaggerContainer>
  );
}
