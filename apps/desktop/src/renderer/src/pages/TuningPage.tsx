import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Cpu,
  Fan,
  Gauge,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MousePollingTester } from '@/components/tuning/MousePollingTester';
import type {
  CpuTopologyInfo,
  FanCurveConfig,
  FanCurveMode,
  FanCurvePoint,
  GpuTuningInfo,
  PciDevicePriority,
  PciInterruptDevice,
  PciInterruptPolicy,
  VoltageCurvePoint,
} from '@krovex/shared';
import {
  Badge,
  Button,
  Card,
  Select,
  Slider,
  StaggerContainer,
  StaggerItem,
  Tabs,
  Toggle,
  toast,
} from '@/components/ui';

type TuningTab = 'gpu' | 'fan' | 'interrupts';

const FAN_PRESETS: Record<string, FanCurvePoint[]> = {
  'Krovex Balanced': [
    { tempC: 0, fanPct: 30 },
    { tempC: 30, fanPct: 30 },
    { tempC: 50, fanPct: 55 },
    { tempC: 65, fanPct: 80 },
    { tempC: 78, fanPct: 100 },
  ],
  Silent: [
    { tempC: 0, fanPct: 25 },
    { tempC: 40, fanPct: 25 },
    { tempC: 60, fanPct: 45 },
    { tempC: 75, fanPct: 75 },
    { tempC: 85, fanPct: 100 },
  ],
  'Max Cooling': [
    { tempC: 0, fanPct: 45 },
    { tempC: 25, fanPct: 45 },
    { tempC: 45, fanPct: 70 },
    { tempC: 60, fanPct: 90 },
    { tempC: 70, fanPct: 100 },
  ],
};

function interpolateFanAtTemp(points: FanCurvePoint[], tempC: number): number {
  const sorted = [...points].sort((a, b) => a.tempC - b.tempC);
  if (sorted.length === 0) return 30;
  if (tempC <= sorted[0]!.tempC) return sorted[0]!.fanPct;
  if (tempC >= sorted[sorted.length - 1]!.tempC) return sorted[sorted.length - 1]!.fanPct;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    if (tempC >= a.tempC && tempC <= b.tempC) {
      const span = Math.max(1, b.tempC - a.tempC);
      const ratio = (tempC - a.tempC) / span;
      return Math.round(a.fanPct + ratio * (b.fanPct - a.fanPct));
    }
  }
  return 50;
}

export function TuningPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TuningTab>('gpu');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // GPU Tuning state
  const [gpu, setGpu] = useState<GpuTuningInfo | null>(null);
  const [powerLimitW, setPowerLimitW] = useState(220);
  const [targetTempC, setTargetTempC] = useState(83);
  const [coreOffsetMHz, setCoreOffsetMHz] = useState(0);
  const [memOffsetMHz, setMemOffsetMHz] = useState(0);
  const [watchdogEnabled, setWatchdogEnabled] = useState(true);
  const [showVoltageCurve, setShowVoltageCurve] = useState(false);
  const [voltageCurve, setVoltageCurve] = useState<VoltageCurvePoint[]>([]);

  // Fan Curve state
  const [fanCfg, setFanCfg] = useState<FanCurveConfig>({
    mode: 'default',
    presetName: 'Krovex Balanced',
    points: FAN_PRESETS['Krovex Balanced']!,
  });
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Interrupt Policy / MSI Mode / Affinity state
  const [topology, setTopology] = useState<CpuTopologyInfo | null>(null);
  const [devices, setDevices] = useState<PciInterruptDevice[]>([]);
  const [selectedDevId, setSelectedDevId] = useState<string>('');
  const [msiEnabled, setMsiEnabled] = useState(true);
  const [msiLimit, setMsiLimit] = useState(0);
  const [devicePriority, setDevicePriority] = useState<PciDevicePriority>('Undefined');
  const [interruptPolicy, setInterruptPolicy] = useState<PciInterruptPolicy>('Default');
  const [affinityThreads, setAffinityThreads] = useState<number[]>([]);

  const initialDevSelectedRef = useRef(false);

  const loadAll = useCallback(async () => {
    if (!window.krovex) {
      setLoading(false);
      return;
    }
    try {
      const [gpuInfo, fan, topo, devs] = await Promise.all([
        window.krovex.tuning.getGpuInfo(),
        window.krovex.tuning.getFanCurve(),
        window.krovex.tuning.getCpuTopology(),
        window.krovex.tuning.listInterruptDevices(),
      ]);
      setGpu(gpuInfo);
      setPowerLimitW(Math.round(gpuInfo.powerDefaultW));
      setTargetTempC(gpuInfo.targetTempC);
      setCoreOffsetMHz(gpuInfo.coreOffsetMHz);
      setMemOffsetMHz(gpuInfo.memOffsetMHz);
      setWatchdogEnabled(gpuInfo.watchdogActive);
      setVoltageCurve(gpuInfo.voltageCurve);
      setFanCfg(fan);
      setTopology(topo);
      setDevices(devs);
      if (devs.length > 0 && !initialDevSelectedRef.current) {
        initialDevSelectedRef.current = true;
        const first = devs[0]!;
        setSelectedDevId(first.instanceId);
        setMsiEnabled(first.msiEnabled);
        setMsiLimit(first.msiLimit);
        setDevicePriority(first.devicePriority);
        setInterruptPolicy(first.interruptPolicy);
        setAffinityThreads(first.affinityThreads);
      }
    } catch {
      toast('Failed to read hardware tuning telemetry from Krovex Helper', 'warning');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Refresh live GPU temp/power/clocks every 3s while on GPU or Fan tabs
  useEffect(() => {
    if (!window.krovex || (tab !== 'gpu' && tab !== 'fan')) return;
    const id = setInterval(() => {
      void window.krovex.tuning
        .getGpuInfo()
        .then((info) => setGpu(info))
        .catch(() => {});
    }, 3000);
    return () => clearInterval(id);
  }, [tab]);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.instanceId === selectedDevId) ?? null,
    [devices, selectedDevId]
  );

  const selectDevice = (dev: PciInterruptDevice) => {
    setSelectedDevId(dev.instanceId);
    setMsiEnabled(dev.msiEnabled);
    setMsiLimit(dev.msiLimit);
    setDevicePriority(dev.devicePriority);
    setInterruptPolicy(dev.interruptPolicy);
    setAffinityThreads(dev.affinityThreads);
  };

  const handleApplyGpuTuning = async () => {
    if (!window.krovex) return;
    setBusy(true);
    try {
      const res = await window.krovex.tuning.applyGpuTuning({
        powerLimitW,
        targetTempC,
        coreOffsetMHz,
        memOffsetMHz,
        voltageCurve,
        watchdogEnabled,
      });
      if (!res.ok) {
        toast(res.error ?? 'Failed to apply GPU tuning', 'danger');
      } else {
        if (res.info) setGpu(res.info);
        toast(`GPU Tuning applied: ${res.appliedSummary ?? 'OK'}`, 'success');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetGpuTuning = async () => {
    if (!window.krovex) return;
    setBusy(true);
    try {
      const res = await window.krovex.tuning.resetGpuTuning();
      if (res.info) {
        setGpu(res.info);
        setPowerLimitW(Math.round(res.info.powerDefaultW));
        setTargetTempC(res.info.targetTempC);
        setCoreOffsetMHz(0);
        setMemOffsetMHz(0);
        setVoltageCurve(res.info.voltageCurve);
      }
      toast('GPU restored to stock defaults', 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyFanCurve = async () => {
    if (!window.krovex) return;
    setBusy(true);
    try {
      const res = await window.krovex.tuning.applyFanCurve(fanCfg);
      if (!res.ok) {
        toast(res.error ?? 'Failed to save fan curve', 'danger');
      } else {
        setFanCfg(res.config);
        toast(`Fan curve applied (${res.config.presetName} · ${res.config.mode})`, 'success');
      }
    } finally {
      setBusy(false);
    }
  };

  // Interactive SVG Fan Curve pointer drag
  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const padL = 44;
    const padR = 16;
    const padT = 16;
    const padB = 30;
    const plotW = 540 - padL - padR;
    const plotH = 260 - padT - padB;

    const svgX = ((e.clientX - rect.left) / rect.width) * 540;
    const svgY = ((e.clientY - rect.top) / rect.height) * 260;

    const rawTemp = Math.round(((svgX - padL) / plotW) * 100);
    const rawFan = Math.round((1 - (svgY - padT) / plotH) * 100);

    setFanCfg((prev) => {
      const pts = [...prev.points];
      const minTemp = draggingIdx === 0 ? 0 : (pts[draggingIdx - 1]?.tempC ?? 0) + 2;
      const maxTemp =
        draggingIdx === pts.length - 1 ? 100 : (pts[draggingIdx + 1]?.tempC ?? 100) - 2;
      pts[draggingIdx] = {
        tempC: Math.max(minTemp, Math.min(maxTemp, rawTemp)),
        fanPct: Math.max(25, Math.min(100, rawFan)),
      };
      return { ...prev, presetName: 'Custom Curve', points: pts };
    });
  };

  const toggleThread = (threadId: number) => {
    setInterruptPolicy('SpecifiedProcessors');
    setAffinityThreads((prev) =>
      prev.includes(threadId) ? prev.filter((t) => t !== threadId) : [...prev, threadId].sort((a, b) => a - b)
    );
  };

  const handleApplyInterrupt = async () => {
    if (!window.krovex || !selectedDevice) return;
    setBusy(true);
    try {
      const res = await window.krovex.tuning.applyInterruptPolicy({
        instanceId: selectedDevice.instanceId,
        msiEnabled,
        msiLimit,
        devicePriority,
        interruptPolicy,
        affinityThreads,
      });
      if (!res.ok) {
        toast(res.error ?? 'Failed to apply interrupt policy', 'danger');
      } else {
        toast(res.summary ?? 'Interrupt policy applied (reboot required)', 'success');
        const devs = await window.krovex.tuning.listInterruptDevices();
        setDevices(devs);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAutoOptimizeInterrupts = async () => {
    if (!window.krovex) return;
    setBusy(true);
    try {
      const res = await window.krovex.tuning.autoOptimizeInterrupts();
      if (!res.ok) {
        toast(res.error ?? 'Auto-optimize failed', 'danger');
      } else {
        toast(res.summary ?? 'GPU & NIC interrupts optimized off Core 0 (reboot required)', 'success');
        const devs = await window.krovex.tuning.listInterruptDevices();
        setDevices(devs);
        const refreshed = devs.find((d) => d.instanceId === selectedDevId);
        if (refreshed) selectDevice(refreshed);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetInterruptDevice = async () => {
    if (!window.krovex || !selectedDevice) return;
    setBusy(true);
    try {
      const res = await window.krovex.tuning.resetInterruptDevice(selectedDevice.instanceId);
      if (!res.ok) {
        toast(res.error ?? 'Reset failed', 'danger');
      } else {
        toast(res.summary ?? 'Restored interrupt defaults', 'success');
        const devs = await window.krovex.tuning.listInterruptDevices();
        setDevices(devs);
        const refreshed = devs.find((d) => d.instanceId === selectedDevId);
        if (refreshed) selectDevice(refreshed);
      }
    } finally {
      setBusy(false);
    }
  };

  // Group P-Core threads into physical core pairs (T0/T1, T2/T3, ...)
  const pCorePairs = useMemo(() => {
    if (!topology) return [];
    const pairs: Array<{ coreIndex: number; threads: number[] }> = [];
    for (let i = 0; i < topology.pCoreThreads.length; i += 2) {
      const pair = topology.pCoreThreads.slice(i, i + 2);
      pairs.push({ coreIndex: pair[0] ?? i, threads: pair });
    }
    return pairs;
  }, [topology]);

  // SVG Fan Curve coordinates helper
  const toSvgX = (temp: number) => 44 + (temp / 100) * (540 - 44 - 16);
  const toSvgY = (fan: number) => 16 + (1 - fan / 100) * (260 - 16 - 30);

  const fanLinePath = useMemo(() => {
    const pts = [...fanCfg.points].sort((a, b) => a.tempC - b.tempC);
    if (pts.length === 0) return '';
    const coords = pts.map((p) => `${toSvgX(p.tempC)},${toSvgY(p.fanPct)}`);
    const last = pts[pts.length - 1]!;
    if (last.tempC < 100) coords.push(`${toSvgX(100)},${toSvgY(last.fanPct)}`);
    return `M ${coords.join(' L ')}`;
  }, [fanCfg.points]);

  const fanAreaPath = useMemo(() => {
    if (!fanLinePath) return '';
    return `${fanLinePath} L ${toSvgX(100)},${toSvgY(0)} L ${toSvgX(0)},${toSvgY(0)} Z`;
  }, [fanLinePath]);

  const currentGpuTemp = gpu?.tempC ?? 48;
  const targetFanAtTemp = interpolateFanAtTemp(fanCfg.points, currentGpuTemp);

  return (
    <StaggerContainer className="space-y-5">
      {/* Header */}
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">
              {t('ui.tuning.title')}
            </h1>
            <Badge variant="accent">{gpu?.apiName ?? 'Hardware API'}</Badge>
            <Badge variant="success" dot>
              {t('ui.common.antiCheatSafeNoDrivers')}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">{t('ui.tuning.subtitle')}</p>
        </div>

        <Button size="sm" variant="ghost" loading={loading} onClick={() => void loadAll()}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t('ui.tuning.refreshHardware')}
        </Button>
      </StaggerItem>

      {/* Top Tabs */}
      <StaggerItem>
        <Tabs<TuningTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'gpu', label: t('ui.tuning.tabGpu') },
            { value: 'fan', label: t('ui.tuning.tabFan') },
            { value: 'interrupts', label: `${t('ui.tuning.tabInterrupts')} (${devices.length})` },
          ]}
        />
      </StaggerItem>

      {/* ── TAB 1: GPU TUNING & OVERCLOCKING ────────────────────────────────── */}
      {tab === 'gpu' && (
        <div className="space-y-4">
          {/* Live GPU Telemetry Strip */}
          <Card padding="md">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Gauge className="h-4 w-4 text-kx-accent" />
                  <h2 className="text-sm font-semibold text-kx-text">
                    {gpu?.name ?? 'Detecting GPU...'}
                  </h2>
                  <Badge variant="neutral">Driver {gpu?.driverVersion ?? '-'}</Badge>
                </div>
                {gpu?.note && <p className="mt-1 text-[11px] text-kx-muted">{gpu.note}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className="text-kx-muted">{t('extra.tuningExtra.temp')}</span>
                  <p className="tabular-nums-mono font-semibold text-kx-text">{gpu?.tempC ?? 0} °C</p>
                </div>
                <div>
                  <span className="text-kx-muted">{t('extra.tuningExtra.power')}</span>
                  <p className="tabular-nums-mono font-semibold text-kx-text">{gpu?.powerW ?? 0} W</p>
                </div>
                <div>
                  <span className="text-kx-muted">{t('extra.tuningExtra.core')}</span>
                  <p className="tabular-nums-mono font-semibold text-kx-text">
                    {gpu?.coreClockMHz ?? 0} MHz
                  </p>
                </div>
                <div>
                  <span className="text-kx-muted">{t('extra.tuningExtra.memory')}</span>
                  <p className="tabular-nums-mono font-semibold text-kx-text">
                    {gpu?.memClockMHz ?? 0} MHz
                  </p>
                </div>
                <div>
                  <span className="text-kx-muted">Fan</span>
                  <p className="tabular-nums-mono font-semibold text-kx-text">
                    {gpu?.fanSpeedPct ?? 0}%
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Power & Temperature Controls */}
          <Card padding="md" className="space-y-5">
            <div className="flex items-center justify-between border-b border-kx-border pb-3">
              <div className="flex items-center gap-2">
                <Thermometer className="h-4 w-4 text-kx-accent" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-kx-text">
                  {t('ui.tuning.powerAndTemp')}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowVoltageCurve((v) => !v)}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {showVoltageCurve ? t('ui.tuning.hideVoltageCurve') : t('ui.tuning.voltageCurve')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void handleResetGpuTuning()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('ui.tuning.stockDefault')}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-kx-text">{t('ui.tuning.powerLimit')}</p>
                    <p className="text-[11px] text-kx-muted">{t('ui.tuning.powerLimitDesc')}</p>
                  </div>
                  <span className="tabular-nums-mono rounded border border-kx-border bg-kx-bg px-2.5 py-1 text-xs font-semibold text-kx-text">
                    {powerLimitW} W
                  </span>
                </div>
                <Slider
                  min={gpu?.powerMinW ?? 100}
                  max={gpu?.powerMaxW ?? 350}
                  step={5}
                  value={powerLimitW}
                  onChange={setPowerLimitW}
                />
                <div className="flex justify-between text-[10px] text-kx-subtle tabular-nums-mono">
                  <span>{gpu?.powerMinW ?? 100} W</span>
                  <span>{gpu?.powerMaxW ?? 350} W</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-kx-text">{t('ui.tuning.targetTemp')}</p>
                    <p className="text-[11px] text-kx-muted">{t('ui.tuning.targetTempDesc')}</p>
                  </div>
                  <span className="tabular-nums-mono rounded border border-kx-border bg-kx-bg px-2.5 py-1 text-xs font-semibold text-kx-text">
                    {targetTempC} °C
                  </span>
                </div>
                <Slider
                  min={gpu?.targetTempMinC ?? 65}
                  max={gpu?.targetTempMaxC ?? 90}
                  step={1}
                  value={targetTempC}
                  onChange={setTargetTempC}
                />
                <div className="flex justify-between text-[10px] text-kx-subtle tabular-nums-mono">
                  <span>{gpu?.targetTempMinC ?? 65} °C</span>
                  <span>{gpu?.targetTempMaxC ?? 90} °C</span>
                </div>
              </div>
            </div>

            {/* Clocks */}
            <div className="border-t border-kx-border pt-4">
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-kx-text">
                {t('ui.tuning.clocksTitle')}
              </h3>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-kx-text">{t('ui.tuning.coreOffset')}</p>
                      <p className="text-[11px] text-kx-muted">{t('ui.tuning.coreOffsetDesc')}</p>
                    </div>
                    <span className="tabular-nums-mono rounded border border-kx-border bg-kx-bg px-2.5 py-1 text-xs font-semibold text-kx-text">
                      {coreOffsetMHz >= 0 ? `+${coreOffsetMHz}` : coreOffsetMHz} MHz
                    </span>
                  </div>
                  <Slider
                    min={-300}
                    max={300}
                    step={15}
                    value={coreOffsetMHz}
                    onChange={setCoreOffsetMHz}
                  />
                  <div className="flex justify-between text-[10px] text-kx-subtle tabular-nums-mono">
                    <span>-300 MHz</span>
                    <span>0 MHz</span>
                    <span>+300 MHz</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-kx-text">{t('ui.tuning.memOffset')}</p>
                      <p className="text-[11px] text-kx-muted">{t('ui.tuning.memOffsetDesc')}</p>
                    </div>
                    <span className="tabular-nums-mono rounded border border-kx-border bg-kx-bg px-2.5 py-1 text-xs font-semibold text-kx-text">
                      {memOffsetMHz >= 0 ? `+${memOffsetMHz}` : memOffsetMHz} MHz
                    </span>
                  </div>
                  <Slider
                    min={-500}
                    max={1000}
                    step={25}
                    value={memOffsetMHz}
                    onChange={setMemOffsetMHz}
                  />
                  <div className="flex justify-between text-[10px] text-kx-subtle tabular-nums-mono">
                    <span>-500 MHz</span>
                    <span>0 MHz</span>
                    <span>+1000 MHz</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Optional Voltage / Frequency Curve Editor */}
            {showVoltageCurve && voltageCurve.length > 0 && (
              <div className="rounded-kx border border-kx-border bg-kx-bg/70 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-kx-text">{t('extra.tuningExtra.vfCurveTitle')}</h4>
                    <p className="text-[11px] text-kx-muted">{t('extra.tuningExtra.vfCurveDesc')}</p>
                  </div>
                  <Badge variant="neutral">{voltageCurve.length} points</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {voltageCurve.map((pt, idx) => (
                    <div
                      key={pt.voltageMv}
                      className="rounded border border-kx-border bg-kx-surface p-2.5 text-center"
                    >
                      <span className="tabular-nums-mono text-[11px] text-kx-muted">
                        {pt.voltageMv} mV
                      </span>
                      <div className="mt-1.5 flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setVoltageCurve((prev) =>
                              prev.map((v, i) =>
                                i === idx ? { ...v, clockMHz: Math.max(600, v.clockMHz - 15) } : v
                              )
                            )
                          }
                          className="h-6 w-6 rounded border border-kx-border bg-kx-bg text-xs text-kx-text hover:border-kx-accent"
                        >
                          -
                        </button>
                        <span className="tabular-nums-mono min-w-[54px] text-xs font-semibold text-kx-text">
                          {pt.clockMHz}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setVoltageCurve((prev) =>
                              prev.map((v, i) =>
                                i === idx ? { ...v, clockMHz: Math.min(3300, v.clockMHz + 15) } : v
                              )
                            )
                          }
                          className="h-6 w-6 rounded border border-kx-border bg-kx-bg text-xs text-kx-text hover:border-kx-accent"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-[10px] text-kx-subtle">MHz</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Watchdog + Apply Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-kx-border pt-4">
              <div className="flex items-center gap-3">
                <Toggle
                  checked={watchdogEnabled}
                  onChange={setWatchdogEnabled}
                  label="Safety Watchdog"
                />
                <div>
                  <p className="text-xs font-medium text-kx-text">{t('ui.tuning.watchdogTitle')}</p>
                  <p className="text-[11px] text-kx-muted">{t('ui.tuning.watchdogDesc')}</p>
                </div>
              </div>

              <Button size="sm" loading={busy} onClick={() => void handleApplyGpuTuning()}>
                <Sparkles className="h-3.5 w-3.5" />
                {t('ui.tuning.applyGpuTuning')}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* ── TAB 2: INTERACTIVE FAN CURVE ────────────────────────────────────── */}
      {tab === 'fan' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card padding="md" className="lg:col-span-2">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-kx-text">
                  {t('ui.tuning.fanCurveTitle')}
                </h2>
                <p className="text-[11px] text-kx-muted">{t('ui.tuning.fanCurveDesc')}</p>
              </div>
              <Tabs<FanCurveMode>
                value={fanCfg.mode}
                onChange={(mode) => setFanCfg((prev) => ({ ...prev, mode }))}
                options={[
                  { value: 'default', label: t('ui.tuning.driverDefault') },
                  { value: 'always', label: t('ui.tuning.always') },
                  { value: 'ingame', label: t('ui.tuning.inGame') },
                ]}
              />
            </div>

            <div className="rounded-kx border border-kx-border bg-kx-bg p-3">
              <svg
                ref={svgRef}
                viewBox="0 0 540 260"
                className="h-64 w-full select-none touch-none"
                onPointerMove={handleSvgPointerMove}
                onPointerUp={() => setDraggingIdx(null)}
                onPointerLeave={() => setDraggingIdx(null)}
              >
                <defs>
                  <linearGradient id="kxFanFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF4B2B" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#FF4B2B" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Grid lines */}
                {[0, 20, 40, 60, 80, 100].map((v) => (
                  <g key={`grid-${v}`}>
                    <line
                      x1={toSvgX(0)}
                      y1={toSvgY(v)}
                      x2={toSvgX(100)}
                      y2={toSvgY(v)}
                      stroke="#23262E"
                      strokeWidth="1"
                    />
                    <text
                      x={36}
                      y={toSvgY(v) + 3}
                      textAnchor="end"
                      fill="#8B92A5"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {v}%
                    </text>
                    <line
                      x1={toSvgX(v)}
                      y1={toSvgY(0)}
                      x2={toSvgX(v)}
                      y2={toSvgY(100)}
                      stroke="#1B1E25"
                      strokeWidth="1"
                    />
                    <text
                      x={toSvgX(v)}
                      y={248}
                      textAnchor="middle"
                      fill="#8B92A5"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {v}°C
                    </text>
                  </g>
                ))}

                {/* Area fill & curve line */}
                <path d={fanAreaPath} fill="url(#kxFanFill)" />
                <path d={fanLinePath} fill="none" stroke="#FF4B2B" strokeWidth="2.5" />

                {/* Current live GPU operating point */}
                <circle
                  cx={toSvgX(currentGpuTemp)}
                  cy={toSvgY(targetFanAtTemp)}
                  r="5"
                  fill="#FFFFFF"
                  stroke="#FF4B2B"
                  strokeWidth="2"
                />

                {/* Draggable diamond nodes */}
                {fanCfg.points.map((pt, idx) => {
                  const cx = toSvgX(pt.tempC);
                  const cy = toSvgY(pt.fanPct);
                  return (
                    <g
                      key={idx}
                      transform={`translate(${cx}, ${cy})`}
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setDraggingIdx(idx);
                      }}
                    >
                      <rect
                        x="-6"
                        y="-6"
                        width="12"
                        height="12"
                        transform="rotate(45)"
                        fill={draggingIdx === idx ? '#FF4B2B' : '#14161B'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          </Card>

          {/* Fan Presets & Live RPM */}
          <Card padding="md" className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Fan className="h-4 w-4 text-kx-accent" />
                <h3 className="text-sm font-semibold text-kx-text">{t('ui.tuning.fanPresets')}</h3>
              </div>

              <div className="space-y-2">
                {Object.entries(FAN_PRESETS).map(([name, pts]) => {
                  const active = fanCfg.presetName === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() =>
                        setFanCfg((prev) => ({
                          ...prev,
                          presetName: name,
                          points: pts.map((p) => ({ ...p })),
                        }))
                      }
                      className={`flex w-full items-center justify-between rounded-kx border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-kx-accent bg-kx-accent-muted text-kx-text'
                          : 'border-kx-border bg-kx-bg/60 text-kx-muted hover:border-kx-border-strong hover:text-kx-text'
                      }`}
                    >
                      <span>{name}</span>
                      {active && <Check className="h-3.5 w-3.5 text-kx-accent" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-kx-border pt-4">
              <div className="space-y-1 rounded-kx border border-kx-border bg-kx-bg/70 p-3 text-xs tabular-nums-mono">
                <div className="flex justify-between">
                  <span className="text-kx-muted">{t('extra.tuningExtra.fan1')}</span>
                  <span className="text-kx-text">
                    {gpu?.fanSpeedPct ?? targetFanAtTemp}% · {gpu?.fanRpm ?? 1450} RPM
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-kx-muted">{t('extra.tuningExtra.fan2')}</span>
                  <span className="text-kx-text">
                    {gpu?.fanSpeedPct ?? targetFanAtTemp}% · {gpu?.fanRpm ?? 1450} RPM
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-kx-muted">{t('extra.tuningExtra.gpuTemp')}</span>
                  <span className="font-semibold text-kx-accent">{currentGpuTemp} °C</span>
                </div>
              </div>

              <Button
                size="sm"
                className="w-full"
                loading={busy}
                onClick={() => void handleApplyFanCurve()}
              >
                {t('ui.tuning.applyFanCurve')}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* ── TAB 3: INTERRUPT POLICY, MSI MODE & P-CORE / E-CORE AFFINITY ──── */}
      {tab === 'interrupts' && (
        <div className="space-y-4">
          {/* CPU Info & Auto-Optimize Bar */}
          <Card padding="md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Cpu className="h-5 w-5 text-kx-accent" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-kx-text">
                      {topology?.modelName ?? 'Processor Topology'}
                    </h2>
                    <Badge variant="neutral">
                      {topology?.logicalProcessors ?? 0} Threads
                    </Badge>
                    {topology && topology.maxClockMHz > 0 && (
                      <Badge variant="neutral">{topology.maxClockMHz} MHz Base</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-kx-muted">{t('ui.tuning.interruptsDesc')}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void handleAutoOptimizeInterrupts()}
                >
                  <Sparkles className="h-3.5 w-3.5 text-kx-accent" />
                  {t('ui.tuning.autoOptimize')}
                </Button>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* PCIe Device List */}
            <Card padding="md" className="space-y-2 lg:col-span-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-kx-muted">
                {t('ui.tuning.pcieDevices')} ({devices.length})
              </h3>
              <div className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
                {devices.map((dev) => {
                  const isSel = dev.instanceId === selectedDevId;
                  return (
                    <button
                      key={dev.instanceId}
                      type="button"
                      onClick={() => selectDevice(dev)}
                      className={`w-full rounded-kx border px-3 py-2.5 text-left transition-colors ${
                        isSel
                          ? 'border-kx-accent bg-kx-accent-muted text-kx-text'
                          : 'border-kx-border bg-kx-bg/60 text-kx-muted hover:border-kx-border-strong hover:text-kx-text'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-kx-text">
                          {dev.friendlyName}
                        </span>
                        <Badge variant={dev.deviceClass === 'gpu' ? 'accent' : 'neutral'}>
                          {dev.deviceClass.toUpperCase()}
                        </Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-kx-muted">
                        <span>MSI: {dev.msiEnabled ? 'On' : 'Off'}</span>
                        <span>·</span>
                        <span>
                          {dev.interruptPolicy === 'SpecifiedProcessors'
                            ? `Pinned (${dev.affinityThreads.length}T)`
                            : 'Default'}
                        </span>
                        {dev.hasBackup && <span className="text-kx-success">· Backed up</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Interrupt Settings + P-Core / E-Core Affinity Grid */}
            <Card padding="md" className="space-y-5 lg:col-span-2">
              {selectedDevice ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kx-border pb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-kx-text">
                        {selectedDevice.friendlyName}
                      </h3>
                      <p className="tabular-nums-mono text-[10px] text-kx-subtle">
                        {selectedDevice.instanceId}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void handleResetInterruptDevice()}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('ui.common.default')}
                      </Button>
                      <Button
                        size="sm"
                        loading={busy}
                        onClick={() => void handleApplyInterrupt()}
                      >
                        {t('ui.tuning.applyPolicy')}
                      </Button>
                    </div>
                  </div>

                  {/* Interrupt Settings Row */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
                      <span className="text-[11px] text-kx-muted">{t('ui.tuning.msiMode')}</span>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-kx-text">
                          {msiEnabled ? 'On' : 'Off'}
                        </span>
                        <Toggle
                          checked={msiEnabled}
                          onChange={setMsiEnabled}
                          label={t('ui.tuning.msiMode')}
                        />
                      </div>
                    </div>

                    <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
                      <span className="text-[11px] text-kx-muted">{t('ui.tuning.msiLimit')}</span>
                      <input
                        type="number"
                        min={0}
                        max={2048}
                        value={msiLimit}
                        onChange={(e) => setMsiLimit(Math.max(0, Number(e.target.value) || 0))}
                        className="tabular-nums-mono mt-1.5 h-8 w-full rounded border border-kx-border bg-kx-surface px-2 text-xs text-kx-text focus:border-kx-accent focus:outline-none"
                      />
                    </div>

                    <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
                      <span className="text-[11px] text-kx-muted">{t('ui.tuning.devicePriority')}</span>
                      <div className="mt-1.5">
                        <Select<PciDevicePriority>
                          value={devicePriority}
                          onChange={setDevicePriority}
                          options={[
                            { value: 'Undefined', label: 'Undefined' },
                            { value: 'Low', label: 'Low' },
                            { value: 'Normal', label: 'Normal' },
                            { value: 'High', label: 'High' },
                          ]}
                        />
                      </div>
                    </div>

                    <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
                      <span className="text-[11px] text-kx-muted">{t('ui.tuning.interruptPolicy')}</span>
                      <div className="mt-1.5">
                        <Select<PciInterruptPolicy>
                          value={interruptPolicy}
                          onChange={setInterruptPolicy}
                          options={[
                            { value: 'Default', label: t('ui.common.default') },
                            { value: 'SpecifiedProcessors', label: 'Specified' },
                          ]}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Processor Affinity Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-kx-text">
                        {t('ui.tuning.processorAffinity')}
                      </h4>
                      <span className="tabular-nums-mono text-[11px] text-kx-muted">
                        {affinityThreads.length} / {topology?.logicalProcessors ?? 0} threads
                      </span>
                    </div>

                    {/* Performance Cores */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-[11px] text-kx-muted">
                        <span className="font-medium text-kx-text">{t('ui.tuning.pCores')}</span>
                        <span className="tabular-nums-mono">
                          {pCorePairs.length} Cores · {topology?.pCoreThreads.length ?? 0} Threads
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {pCorePairs.map((core) => {
                          const hasSelected = core.threads.some((t) =>
                            affinityThreads.includes(t)
                          );
                          return (
                            <div
                              key={core.coreIndex}
                              className={`rounded-kx border p-2.5 transition-colors ${
                                hasSelected
                                  ? 'border-kx-accent bg-kx-accent-muted/30'
                                  : 'border-kx-border bg-kx-bg/60'
                              }`}
                            >
                              <span className="text-[11px] font-medium text-kx-muted">
                                Core {core.coreIndex}
                              </span>
                              <div className="mt-1.5 space-y-1">
                                {core.threads.map((tId) => {
                                  const checked = affinityThreads.includes(tId);
                                  return (
                                    <button
                                      key={tId}
                                      type="button"
                                      onClick={() => toggleThread(tId)}
                                      className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-kx-surface-hover"
                                    >
                                      <span
                                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                                          checked
                                            ? 'border-kx-accent bg-kx-accent text-white'
                                            : 'border-kx-border-strong bg-kx-surface text-transparent'
                                        }`}
                                      >
                                        <Check className="h-3 w-3 stroke-[2.5]" />
                                      </span>
                                      <span className="tabular-nums-mono text-kx-text">T{tId}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Efficiency Cores (Hybrid Intel CPUs) */}
                    {topology && topology.eCoreThreads.length > 0 && (
                      <div className="pt-2">
                        <div className="mb-2 flex items-center justify-between text-[11px] text-kx-muted">
                          <span className="font-medium text-kx-text">{t('ui.tuning.eCores')}</span>
                          <span className="tabular-nums-mono">
                            {topology.eCoreThreads.length} Cores × 1 Thread
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                          {topology.eCoreThreads.map((tId) => {
                            const checked = affinityThreads.includes(tId);
                            return (
                              <button
                                key={tId}
                                type="button"
                                onClick={() => toggleThread(tId)}
                                className={`flex items-center gap-2 rounded-kx border px-2.5 py-2 text-xs transition-colors ${
                                  checked
                                    ? 'border-kx-accent bg-kx-accent-muted text-kx-text'
                                    : 'border-kx-border bg-kx-bg/60 text-kx-muted hover:border-kx-border-strong'
                                }`}
                              >
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                                    checked
                                      ? 'border-kx-accent bg-kx-accent text-white'
                                      : 'border-kx-border-strong bg-kx-surface text-transparent'
                                  }`}
                                >
                                  <Check className="h-3 w-3 stroke-[2.5]" />
                                </span>
                                <span className="tabular-nums-mono text-kx-text">T{tId}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-kx-muted">
                  <ShieldCheck className="h-7 w-7 text-kx-subtle" />
                  <p className="mt-2">{t('ui.tuning.selectDeviceHint')}</p>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      <MousePollingTester />
    </StaggerContainer>
  );
}
