'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { trackWebEvent } from '@/components/AnalyticsTracker';
import { useWebLang } from '@/components/LanguageContext';
import {
  Activity,
  Check,
  CheckCircle2,
  Cpu,
  Fan,
  Gamepad2,
  Globe,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';

type SimTab = 'dashboard' | 'autoconfig' | 'presets' | 'tweaks' | 'tuning' | 'games' | 'cleaner';

const SIM_GAMES = [
  { id: 'fivem', name: 'FiveM', img: '/presets/fivem.jpg', pos: 'object-center', badge: 'AC Safe' },
  { id: 'cs2', name: 'CS2', img: '/presets/cs2.jpg', pos: 'object-top', badge: 'Competitive' },
  { id: 'valorant', name: 'VALORANT', img: '/presets/valorant.jpg', pos: 'object-top', badge: 'Vanguard Safe' },
  { id: 'fortnite', name: 'Fortnite', img: '/presets/fortnite.jpg', pos: 'object-center', badge: 'Performance' },
  { id: 'warzone', name: 'Warzone', img: '/presets/warzone.jpg', pos: 'object-top', badge: 'Low Stutter' },
  { id: 'minecraft', name: 'Minecraft', img: '/presets/minecraft.jpg', pos: 'object-center', badge: 'High FPS' },
];

const SIM_GPUS = [
  { id: 'nvidia', name: 'NVIDIA', img: '/presets/nvidia.jpg' },
  { id: 'amd', name: 'AMD Radeon', img: '/presets/amd.png' },
  { id: 'intel', name: 'Intel Arc', img: '/presets/intel-arc.jpg' },
];

const PC_CHECK_SERVICES = [
  'PcaSvc',
  'DPS',
  'DiagTrack',
  'SysMain',
  'EventLog',
  'Appinfo',
  'DusmSvc',
  'Dnscache',
  'BAM',
  'WinDefend',
  'SecurityHealth',
];

const SIM_TWEAKS = [
  { id: 'power', title: 'High / Ultimate Performance Power Plan', cat: 'Performance', risk: 'safe', key: 'powercfg /setactive' },
  { id: 'svchost', title: 'Reduce svchost.exe Processes (32 GB+ RAM)', cat: 'Performance', risk: 'safe', key: 'SvcHostSplitThresholdInKB = 33554432' },
  { id: 'audio', title: 'MMCSS High-Priority Gaming & Pro Audio', cat: 'Performance', risk: 'safe', key: 'Tasks\\Audio\\Priority = 8' },
  { id: 'ntfs', title: 'Disable NTFS Last Access Updates', cat: 'Performance', risk: 'safe', key: 'NtfsDisableLastAccessUpdate = 1' },
  { id: 'wpbt', title: 'Block Motherboard Firmware Injection (WPBT)', cat: 'Performance', risk: 'safe', key: 'DisableWpbtExecution = 1' },
  { id: 'sched', title: 'CPU Scheduler Quantum 0x24 (Short Variable)', cat: 'Performance', risk: 'moderate', key: 'Win32PrioritySeparation = 0x24' },
  { id: 'nagle', title: 'Disable Nagle Algorithm (TCPNoDelay)', cat: 'Network', risk: 'moderate', key: 'TCPNoDelay = 1' },
  { id: 'ipv4', title: 'Prefer IPv4 Over IPv6', cat: 'Network', risk: 'moderate', key: 'Tcpip6\\DisabledComponents = 32' },
  { id: 'llmnr', title: 'Disable LLMNR Multicast Broadcasts', cat: 'Network', risk: 'safe', key: 'EnableMulticast = 0' },
  { id: 'recall', title: 'Disable Windows Recall & Edge/Chrome Telemetry', cat: 'Privacy', risk: 'safe', key: 'DisableAIDataAnalysis = 1' },
];

const FAN_PRESETS: Record<'silent' | 'balanced' | 'aggressive', Array<{ temp: number; fan: number }>> = {
  silent: [
    { temp: 30, fan: 25 },
    { temp: 50, fan: 35 },
    { temp: 70, fan: 60 },
    { temp: 85, fan: 85 },
  ],
  balanced: [
    { temp: 30, fan: 30 },
    { temp: 50, fan: 50 },
    { temp: 70, fan: 78 },
    { temp: 85, fan: 98 },
  ],
  aggressive: [
    { temp: 30, fan: 45 },
    { temp: 50, fan: 70 },
    { temp: 68, fan: 92 },
    { temp: 80, fan: 100 },
  ],
};

export function KrovexSimulator() {
  const { copy, lang, setLang } = useWebLang();
  const [tab, setTab] = useState<SimTab>('dashboard');

  // Module 1: Live Telemetry & Boost state
  const [boostOn, setBoostOn] = useState(false);
  const [tick, setTick] = useState(0);
  const [pingHistory, setPingHistory] = useState<number[]>([22, 24, 21, 26, 23, 25, 22, 24, 27, 23, 22, 25]);
  const [snapshot, setSnapshot] = useState<{ before: number; after: number } | null>(null);

  // Module 2: Multi-game presets & FiveM Guard simulator
  const [selectedGames, setSelectedGames] = useState<string[]>(['fivem', 'cs2']);
  const [selectedGpu, setSelectedGpu] = useState<string>('nvidia');
  const [brokenService, setBrokenService] = useState<string | null>(null);

  // Module 3: Tweaks switchboard
  const [tweakSearch, setTweakSearch] = useState('');
  const [enabledTweaks, setEnabledTweaks] = useState<Set<string>>(
    () => new Set(['power', 'svchost', 'audio', 'ntfs', 'llmnr', 'recall'])
  );

  // Module 1B: AI Auto-Config Radar Scan
  const [aiScanning, setAiScanning] = useState(false);
  const [aiStep, setAiStep] = useState(0);
  const [aiDone, setAiDone] = useState(false);

  // Module 4B: Games Hero Launcher
  const [heroGameId, setHeroGameId] = useState('fivem');
  const [launchedGame, setLaunchedGame] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const runAiRadar = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setAiScanning(true);
    setAiDone(false);
    setAiStep(1);
    scheduleTimer(() => setAiStep(2), 450);
    scheduleTimer(() => setAiStep(3), 900);
    scheduleTimer(() => setAiStep(4), 1350);
    scheduleTimer(() => {
      setAiScanning(false);
      setAiDone(true);
    }, 1750);
  };

  const applyAiPlan = () => {
    setEnabledTweaks(new Set(['power', 'svchost', 'audio', 'ntfs', 'wpbt', 'llmnr', 'recall']));
    setBoostOn(true);
    setAuditLog((logs) => ['AI_AUTO_CONFIG: Applied optimal FiveM-Safe hardware profile with DPAPI backup', ...logs.slice(0, 4)]);
  };
  const [auditLog, setAuditLog] = useState<string[]>([
    'DPAPI backup store initialized (Windows System Restore Point ready)',
  ]);

  // Module 4: Fan curve & CPU Core Affinity (real pointer-draggable points)
  const [fanMode, setFanMode] = useState<'silent' | 'balanced' | 'aggressive' | 'custom'>('balanced');
  const [fanPoints, setFanPoints] = useState<Array<{ temp: number; fan: number }>>(FAN_PRESETS.balanced);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const fanSvgRef = useRef<SVGSVGElement | null>(null);
  const [gpuPowerLimit, setGpuPowerLimit] = useState(300);
  const [irqCores, setIrqCores] = useState<number[]>([0]);

  // Module 5: DNS Benchmark & Cleaner
  const [dnsRunning, setDnsRunning] = useState(false);
  const [dnsResults, setDnsResults] = useState<Array<{ name: string; ip: string; ms: number }> | null>(null);
  const [cleanedGb, setCleanedGb] = useState<number | null>(null);
  const [ghostsCount, setGhostsCount] = useState<number>(14);

  // Live 1s simulator heartbeat
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
      setPingHistory((prev) => {
        const base = boostOn ? 11 : 23;
        const jitter = boostOn ? Math.random() * 2 : Math.random() * 7;
        const next = Math.round((base + jitter) * 10) / 10;
        return [...prev.slice(1), next];
      });
    }, 1000);
    return () => clearInterval(id);
  }, [boostOn]);

  const fiveMSafeMode = selectedGames.includes('fivem');

  const toggleGame = (id: string) => {
    setSelectedGames((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((g) => g !== id) : prev) : [...prev, id]
    );
  };

  const toggleTweak = (tweak: (typeof SIM_TWEAKS)[number]) => {
    if (fiveMSafeMode && tweak.risk !== 'safe') return;
    const adding = !enabledTweaks.has(tweak.id);
    setEnabledTweaks((prev) => {
      const next = new Set(prev);
      if (adding) next.add(tweak.id);
      else next.delete(tweak.id);
      return next;
    });
    setAuditLog((logs) => [
      `${adding ? 'APPLY' : 'REVERT'} ${tweak.key} (DPAPI backup ${adding ? 'saved' : 'restored'})`,
      ...logs.slice(0, 4),
    ]);
  };

  const restoreAllTweaks = () => {
    setEnabledTweaks(new Set());
    setAuditLog((logs) => ['RESTORE_ALL: Every registry & network key restored to Windows defaults', ...logs.slice(0, 4)]);
  };

  const runDnsSim = () => {
    setDnsRunning(true);
    scheduleTimer(() => {
      setDnsResults([
        { name: 'Cloudflare', ip: '1.1.1.1', ms: 7.4 },
        { name: 'Google Public DNS', ip: '8.8.8.8', ms: 11.2 },
        { name: 'Quad9', ip: '9.9.9.9', ms: 14.8 },
        { name: 'OpenDNS', ip: '208.67.222.222', ms: 18.5 },
      ]);
      setDnsRunning(false);
    }, 650);
  };

  const healthScore = useMemo(() => {
    let score = 58 + enabledTweaks.size * 3 + (boostOn ? 12 : 0) + (irqCores.includes(0) ? 0 : 6);
    if (brokenService) score -= 22;
    return Math.max(30, Math.min(100, score));
  }, [enabledTweaks.size, boostOn, irqCores, brokenService]);

  const liveCpu = boostOn ? 11 + (tick % 4) : 24 + (tick % 6);
  const liveProcesses = boostOn ? 94 : 148;
  const livePing = pingHistory[pingHistory.length - 1] ?? 18;
  const liveDpc = irqCores.includes(0) ? (boostOn ? 0.42 : 0.88) : 0.14;
  const liveGpuTemp =
    fanMode === 'aggressive'
      ? 51
      : fanMode === 'balanced'
        ? 58
        : fanMode === 'silent'
          ? 65
          : Math.max(46, Math.round(78 - ((fanPoints[2]?.fan ?? 75) * 0.3)));

  const selectFanPreset = (m: 'silent' | 'balanced' | 'aggressive') => {
    setFanMode(m);
    setFanPoints(FAN_PRESETS[m].map((p) => ({ ...p })));
  };

  const handleFanPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null || !fanSvgRef.current) return;
    const rect = fanSvgRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const rawTemp = Math.round(20 + relX * 75);
    const rawFan = Math.round(Math.max(15, Math.min(100, (1 - relY) * 110)));
    setFanPoints((prev) => {
      const next = prev.map((p) => ({ ...p }));
      const minT = dragIdx > 0 ? (next[dragIdx - 1]?.temp ?? 20) + 5 : 25;
      const maxT = dragIdx < next.length - 1 ? (next[dragIdx + 1]?.temp ?? 95) - 5 : 92;
      next[dragIdx] = {
        temp: Math.max(minT, Math.min(maxT, rawTemp)),
        fan: rawFan,
      };
      return next;
    });
    setFanMode('custom');
  };

  const fanPath = fanPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${((p.temp - 20) / 75) * 280} ${110 - p.fan}`)
    .join(' ');

  return (
    <div
      id="simulator"
      className="relative overflow-hidden rounded-2xl border border-kx-border-strong bg-[#0A0B0E] shadow-[0_32px_120px_-30px_rgba(255,75,43,0.32)]"
    >
      {/* Dynamic Ambient Glow that reacts to Boost State */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: boostOn
            ? 'radial-gradient(640px circle at 18% 0%, rgba(61,220,132,0.12), transparent 65%)'
            : 'radial-gradient(640px circle at 18% 0%, rgba(255,75,43,0.12), transparent 65%)',
        }}
      />

      {/* Simulated Window Title Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-kx-border bg-[#101217] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2.5">
          <img src="/icon.png" alt="Krovex" className="h-5 w-5 rounded" />
          <span className="font-bold tracking-tight text-white">KROVEX</span>
          <span className="rounded bg-kx-bg px-1.5 py-0.5 font-mono text-[10px] text-kx-muted">
            v0.2.0 Interactive Simulator
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
              boostOn
                ? 'border-kx-success/40 bg-kx-success-muted text-kx-success'
                : 'border-kx-accent/35 bg-kx-accent-muted text-kx-accent'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${boostOn ? 'bg-kx-success animate-pulse' : 'bg-kx-accent'}`} />
            {boostOn ? copy.sim.badgeBoost : copy.sim.badgeLive}
          </span>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[10px] text-kx-muted">
          <span className="hidden md:inline">RTX 5070 Ti · Ryzen 7 7800X3D</span>
          <span className="hidden text-kx-success sm:inline">Helper Elevated · DPAPI</span>
          <div className="flex items-center gap-0.5 rounded border border-kx-border bg-kx-bg p-0.5">
            {(['it', 'en', 'es', 'fr', 'de', 'pt'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded px-1.5 py-0.5 uppercase transition-colors ${
                  lang === code ? 'bg-kx-accent text-white font-semibold' : 'text-kx-muted hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Window */}
      <div className="relative z-10 grid min-h-[540px] grid-cols-1 md:grid-cols-12">
        {/* Simulated Sidebar */}
        <aside className="flex flex-row gap-1 overflow-x-auto border-b border-kx-border bg-[#0D0F14] p-2.5 md:col-span-3 md:flex-col md:border-b-0 md:border-r md:p-3">
          {(
            [
              { id: 'dashboard', label: copy.sim.tabs.dashboard, icon: Activity },
              { id: 'autoconfig', label: copy.sim.tabs.autoconfig, icon: Sparkles },
              { id: 'presets', label: copy.sim.tabs.presets, icon: ShieldCheck },
              { id: 'tweaks', label: copy.sim.tabs.tweaks, icon: SlidersHorizontal },
              { id: 'tuning', label: copy.sim.tabs.tuning, icon: Fan },
              { id: 'games', label: copy.sim.tabs.games, icon: Gamepad2 },
              { id: 'cleaner', label: copy.sim.tabs.cleaner, icon: Trash2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  trackWebEvent('simulator', `tab:${item.id}`);
                }}
                className={`flex shrink-0 items-center gap-2.5 rounded-kx px-3 py-2.5 text-left text-xs font-medium transition-all ${
                  active
                    ? 'border border-kx-accent/35 bg-kx-accent-muted text-kx-accent shadow-sm'
                    : 'border border-transparent text-kx-muted hover:bg-kx-surface hover:text-kx-text'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Sidebar Live Score Widget */}
          <div className="mt-auto hidden rounded-kx border border-kx-border bg-kx-bg/80 p-3 md:block">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-kx-muted">Health Score</span>
              <span className="font-mono font-bold text-kx-success">{healthScore}/100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-kx-surface">
              <div
                className="h-full rounded-full bg-gradient-to-r from-kx-accent to-kx-success transition-all duration-500"
                style={{ width: `${healthScore}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-[10px] text-kx-subtle">
              {enabledTweaks.size} tweaks · {liveProcesses} procs
            </p>
          </div>
        </aside>

        {/* Interactive Content Pane */}
        <div className="p-5 sm:p-6 md:col-span-9">
          {/* TAB 1: TELEMETRY & BOOST */}
          {tab === 'dashboard' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">Live Hardware &amp; Boost Simulator</h3>
                  <p className="text-xs text-kx-muted">
                    Toggle Smart Boost to watch background load, timer resolution and ping jitter react live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !boostOn;
                    setBoostOn(next);
                    if (next) setSnapshot({ before: 24.1, after: 11.4 });
                  }}
                  className={`inline-flex items-center gap-2 rounded-kx px-4 py-2 text-xs font-semibold text-white transition-all ${
                    boostOn
                      ? 'bg-kx-success text-[#07110B] shadow-[0_0_24px_-4px_rgba(61,220,132,0.75)]'
                      : 'bg-kx-accent shadow-[0_0_24px_-4px_rgba(255,75,43,0.75)] hover:bg-kx-accent-hover'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {boostOn ? copy.sim.stopBoost : copy.sim.startBoost}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-kx border border-kx-border bg-kx-surface p-3.5">
                  <p className="text-[10px] font-mono uppercase text-kx-muted">CPU Idle Load</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white">{liveCpu}%</p>
                  <p className="mt-0.5 text-[10px] text-kx-muted">Ryzen 7 7800X3D</p>
                </div>
                <div className="rounded-kx border border-kx-border bg-kx-surface p-3.5">
                  <p className="text-[10px] font-mono uppercase text-kx-muted">Processes</p>
                  <p className={`mt-1 font-mono text-2xl font-bold ${boostOn ? 'text-kx-success' : 'text-white'}`}>
                    {liveProcesses}
                  </p>
                  <p className="mt-0.5 text-[10px] text-kx-muted">
                    {boostOn ? '-54 trimmed safely' : 'Stock Windows'}
                  </p>
                </div>
                <div className="rounded-kx border border-kx-border bg-kx-surface p-3.5">
                  <p className="text-[10px] font-mono uppercase text-kx-muted">Timer Resolution</p>
                  <p className={`mt-1 font-mono text-2xl font-bold ${boostOn ? 'text-kx-success' : 'text-kx-warning'}`}>
                    {boostOn ? '0.50ms' : '15.6ms'}
                  </p>
                  <p className="mt-0.5 text-[10px] text-kx-muted">Win 11 Global Timer</p>
                </div>
                <div className="rounded-kx border border-kx-border bg-kx-surface p-3.5">
                  <p className="text-[10px] font-mono uppercase text-kx-muted">Live Ping</p>
                  <p className={`mt-1 font-mono text-2xl font-bold ${boostOn ? 'text-kx-success' : 'text-kx-accent'}`}>
                    {livePing} ms
                  </p>
                  <p className="mt-0.5 text-[10px] text-kx-muted">
                    Jitter: {boostOn ? '0.6 ms' : '3.8 ms'}
                  </p>
                </div>
              </div>

              {/* Live SVG Ping Sparkline */}
              <div className="rounded-kx border border-kx-border bg-kx-surface p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-kx-text">Real-Time Latency Sparkline (1s tick)</span>
                  <span className="font-mono text-[11px] text-kx-muted">eu-central · 1.1.1.1</span>
                </div>
                <svg viewBox="0 0 440 80" className="mt-3 h-20 w-full">
                  <polyline
                    fill="none"
                    stroke={boostOn ? '#3DDC84' : '#FF4B2B'}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    points={pingHistory
                      .map((v, i) => `${(i / (pingHistory.length - 1)) * 440},${75 - Math.min(68, v * 2.2)}`)
                      .join(' ')}
                  />
                </svg>
              </div>

              {snapshot && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-kx border border-kx-success/30 bg-kx-success-muted px-4 py-2.5 text-xs text-kx-success">
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    Before/After Snapshot captured: {snapshot.before}ms -&gt; {snapshot.after}ms ping · Ready to export PNG in desktop app
                  </span>
                </div>
              )}
            </div>
          )}

          {/* TAB 1B: AI AUTO-CONFIG RADAR */}
          {tab === 'autoconfig' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                    <Sparkles className="h-4 w-4 text-kx-accent" />
                    Krovex AI Auto-Config Radar
                  </h3>
                  <p className="text-xs text-kx-muted">
                    Run a live simulated hardware &amp; anti-cheat analysis to build an explained profile.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={aiScanning}
                  onClick={runAiRadar}
                  className="kx-btn-shimmer inline-flex items-center gap-2 rounded-kx bg-kx-accent px-4 py-2 text-xs font-semibold text-white hover:bg-kx-accent-hover disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiScanning ? copy.sim.scanningPc : copy.sim.analyzeHw}
                </button>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-kx-border bg-kx-surface p-5">
                {aiScanning && (
                  <div className="kx-scanline pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-[#FF4B2B]/25 to-transparent" />
                )}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    { step: 1, label: 'CPU & RAM', val: 'Ryzen 7 7800X3D · 32 GB -> SvcHost 32GB Safe' },
                    { step: 2, label: 'GPU Vendor', val: 'NVIDIA RTX 5070 Ti -> HAGS + MPO + NVML' },
                    { step: 3, label: 'FiveM Guard', val: '11 / 11 Services + Defender Verified Safe' },
                    { step: 4, label: 'Network & DNS', val: 'Ethernet Wired -> Cloudflare 1.1.1.1 (7.4ms)' },
                  ].map((item) => {
                    const ready = aiDone || aiStep >= item.step;
                    return (
                      <div
                        key={item.step}
                        className={`rounded-kx border p-3 text-xs transition-all duration-300 ${
                          ready
                            ? 'border-kx-success/35 bg-kx-bg text-kx-text'
                            : 'border-kx-border bg-kx-bg/40 text-kx-subtle'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase">{item.label}</span>
                          {ready && <CheckCircle2 className="h-3.5 w-3.5 text-kx-success" />}
                        </div>
                        <p className="mt-1 font-mono text-[11px]">{ready ? item.val : 'Waiting for scan...'}</p>
                      </div>
                    );
                  })}
                </div>

                {aiDone && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-kx border border-kx-accent/40 bg-kx-accent-muted px-4 py-3 text-xs">
                    <span className="font-medium text-white">
                      Optimal FiveM-Safe Profile Ready (+7 safe tweaks + Smart Boost)
                    </span>
                    <button
                      type="button"
                      onClick={applyAiPlan}
                      className="rounded-kx bg-kx-accent px-3.5 py-1.5 font-semibold text-white hover:bg-kx-accent-hover"
                    >
                      {copy.sim.applyAi}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4B: GAMES HERO LAUNCHER */}
          {tab === 'games' && (() => {
            const hero = SIM_GAMES.find((g) => g.id === heroGameId) ?? SIM_GAMES[0];
            return (
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-xl border border-kx-border-strong bg-kx-surface p-5">
                  <img
                    src={hero.img}
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-kx-bg/95 via-kx-surface/85 to-kx-surface/55" />
                  <div className="relative z-10 flex items-center justify-between gap-4">
                    <div className="space-y-2.5">
                      <span className="inline-block rounded bg-kx-accent-muted px-2 py-0.5 font-mono text-[10px] text-kx-accent">
                        Smart Game Boost · {hero.badge}
                      </span>
                      <h3 className="text-2xl font-bold text-white">{hero.name}</h3>
                      <p className="max-w-md text-xs text-kx-muted">
                        Launches with Krovex Smart Boost active and automatically restores tweaks when you exit.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setBoostOn(true);
                          setLaunchedGame(hero.name);
                        }}
                        className="kx-btn-shimmer inline-flex items-center gap-2 rounded-kx bg-kx-accent px-4 py-2 text-xs font-semibold text-white"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        {launchedGame === hero.name ? `Running ${hero.name} (Boost ON)` : `Launch ${hero.name}`}
                      </button>
                    </div>
                    <img
                      src={hero.img}
                      alt={hero.name}
                      className="hidden h-28 w-20 rounded-kx border border-white/15 object-cover shadow-xl sm:block"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {SIM_GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setHeroGameId(g.id)}
                      className={`relative aspect-[3/4] overflow-hidden rounded-kx border transition-all ${
                        heroGameId === g.id
                          ? 'border-kx-accent ring-2 ring-kx-accent/40'
                          : 'border-kx-border opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img src={g.img} alt={g.name} className={`h-full w-full object-cover ${g.pos}`} />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                      <span className="absolute inset-x-1.5 bottom-1.5 text-left text-[10px] font-semibold text-white">
                        {g.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* TAB 2: PRESETS & FIVEM PC-CHECK GUARD */}
          {tab === 'presets' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">Multi-Game + GPU Presets</h3>
                  <p className="text-xs text-kx-muted">
                    Select or deselect FiveM to watch FiveM Safe Mode &amp; PC-Check Guard react automatically.
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    fiveMSafeMode
                      ? 'border-kx-success/40 bg-kx-success-muted text-kx-success'
                      : 'border-kx-accent/40 bg-kx-accent-muted text-kx-accent'
                  }`}
                >
                  {fiveMSafeMode ? 'FiveM Safe Mode Enforced' : 'Full Competitive Mode Unlocked'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {SIM_GAMES.map((g) => {
                  const active = selectedGames.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGame(g.id)}
                      className={`relative aspect-[3/4] overflow-hidden rounded-kx border text-left transition-all ${
                        active
                          ? 'border-kx-accent ring-2 ring-kx-accent/40'
                          : 'border-kx-border opacity-55 hover:opacity-90'
                      }`}
                    >
                      <img src={g.img} alt={g.name} className={`h-full w-full object-cover ${g.pos}`} />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                      <span className="absolute inset-x-1.5 bottom-1.5 text-[11px] font-semibold text-white">
                        {g.name}
                      </span>
                      {active && (
                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-kx-accent text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {SIM_GPUS.map((gpu) => (
                  <button
                    key={gpu.id}
                    type="button"
                    onClick={() => setSelectedGpu(gpu.id)}
                    className={`flex items-center gap-2 rounded-kx border px-3 py-1.5 text-xs transition-all ${
                      selectedGpu === gpu.id
                        ? 'border-kx-accent bg-kx-accent-muted text-white'
                        : 'border-kx-border bg-kx-surface text-kx-muted hover:text-white'
                    }`}
                  >
                    <img src={gpu.img} alt={gpu.name} className="h-4 w-4 rounded object-cover" />
                    {gpu.name}
                  </button>
                ))}
              </div>

              {/* Interactive FiveM PC-Check Guard */}
              <div
                className={`rounded-kx border p-4 transition-colors ${
                  brokenService
                    ? 'border-kx-danger/45 bg-kx-danger-muted/30'
                    : 'border-kx-success/35 bg-kx-success-muted/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    {brokenService ? (
                      <ShieldAlert className="h-4 w-4 text-kx-danger" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-kx-success" />
                    )}
                    <span>
                      FiveM PC-Check Guard:{' '}
                      {brokenService ? `${brokenService} STOPPED (Ban Risk!)` : '11 / 11 Services + Defender Healthy'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {!brokenService ? (
                      <button
                        type="button"
                        onClick={() => setBrokenService('SysMain')}
                        className="rounded border border-kx-border bg-kx-bg px-2.5 py-1 text-[11px] text-kx-muted hover:text-white"
                      >
                        Simulate Stopped Service
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setBrokenService(null)}
                        className="rounded bg-kx-success px-3 py-1 text-[11px] font-semibold text-[#07110B]"
                      >
                        1-Click Restore for FiveM
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10px]">
                  {PC_CHECK_SERVICES.map((svc) => {
                    const bad = brokenService === svc;
                    return (
                      <span
                        key={svc}
                        className={`rounded border px-2 py-0.5 ${
                          bad
                            ? 'border-kx-danger bg-kx-danger/20 text-kx-danger'
                            : 'border-kx-success/30 bg-kx-bg text-kx-success'
                        }`}
                      >
                        {svc}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TWEAKS SWITCHBOARD & ROLLBACK */}
          {tab === 'tweaks' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">Interactive Tweak Switchboard (92 in App)</h3>
                  <p className="text-xs text-kx-muted">
                    Toggle switches to see real registry targets &amp; DPAPI audit logging in action.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={restoreAllTweaks}
                  className="inline-flex items-center gap-1.5 rounded-kx border border-kx-border-strong bg-kx-surface px-3 py-1.5 text-xs text-kx-text hover:border-kx-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {copy.sim.restoreAll}
                </button>
              </div>

              <input
                type="text"
                value={tweakSearch}
                onChange={(e) => setTweakSearch(e.target.value)}
                placeholder={copy.sim.searchTweaks}
                className="h-8 w-full rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-kx-text placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
              />

              <div className="max-h-56 divide-y divide-kx-border/60 overflow-y-auto rounded-kx border border-kx-border bg-kx-surface">
                {SIM_TWEAKS.filter((tw) =>
                  `${tw.title} ${tw.key} ${tw.cat}`.toLowerCase().includes(tweakSearch.toLowerCase())
                ).map((tw) => {
                  const on = enabledTweaks.has(tw.id);
                  const blocked = fiveMSafeMode && tw.risk !== 'safe';
                  return (
                    <div key={tw.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-medium text-kx-text">{tw.title}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                              tw.risk === 'safe'
                                ? 'bg-kx-success-muted text-kx-success'
                                : 'bg-kx-warning-muted text-kx-warning'
                            }`}
                          >
                            {tw.risk}
                          </span>
                        </div>
                        <p className="truncate font-mono text-[10px] text-kx-subtle">{tw.key}</p>
                      </div>
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => toggleTweak(tw)}
                        className={`h-5 w-10 shrink-0 rounded-full p-0.5 transition-colors ${
                          blocked
                            ? 'cursor-not-allowed bg-kx-border opacity-40'
                            : on
                              ? 'bg-kx-accent'
                              : 'bg-kx-border-strong'
                        }`}
                        title={blocked ? 'Held back by FiveM Safe Mode' : 'Toggle tweak'}
                      >
                        <span
                          className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                            on && !blocked ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-kx border border-kx-border bg-kx-bg p-3 font-mono text-[10px] text-kx-muted">
                <p className="mb-1 text-kx-accent">LIVE DPAPI AUDIT LOG</p>
                {auditLog.map((line, i) => (
                  <p key={i} className="truncate">
                    &gt; {line}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: FAN CURVE & INTERRUPT AFFINITY */}
          {tab === 'tuning' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Interactive Fan Curve */}
              <div className="space-y-3 rounded-kx border border-kx-border bg-kx-surface p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">GPU Fan Curve &amp; Power</span>
                  <span className="font-mono text-xs text-kx-accent">{liveGpuTemp}°C · {gpuPowerLimit}W</span>
                </div>
                <div className="flex gap-1.5">
                  {(['silent', 'balanced', 'aggressive'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => selectFanPreset(m)}
                      className={`flex-1 rounded-kx border py-1.5 text-[11px] font-medium capitalize ${
                        fanMode === m
                          ? 'border-kx-accent bg-kx-accent text-white'
                          : 'border-kx-border bg-kx-bg text-kx-muted hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <svg
                  ref={fanSvgRef}
                  viewBox="0 0 280 115"
                  onPointerMove={handleFanPointerMove}
                  onPointerUp={() => setDragIdx(null)}
                  onPointerLeave={() => setDragIdx(null)}
                  className="h-32 w-full touch-none select-none rounded-kx border border-kx-border bg-kx-bg p-2"
                >
                  {[25, 50, 75].map((pct) => (
                    <line
                      key={pct}
                      x1="0"
                      x2="280"
                      y1={110 - pct}
                      y2={110 - pct}
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="3 3"
                    />
                  ))}
                  <path d={fanPath} fill="none" stroke="#FF4B2B" strokeWidth="2.5" />
                  {fanPoints.map((p, i) => (
                    <g key={i}>
                      <circle
                        cx={((p.temp - 20) / 75) * 280}
                        cy={110 - p.fan}
                        r={dragIdx === i ? '7' : '5.5'}
                        fill={dragIdx === i ? '#3DDC84' : '#FF4B2B'}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        className="cursor-grab active:cursor-grabbing"
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setDragIdx(i);
                        }}
                      />
                      <text
                        x={((p.temp - 20) / 75) * 280}
                        y={Math.max(12, 110 - p.fan - 9)}
                        textAnchor="middle"
                        fill="#A7B0BE"
                        fontSize="8"
                        fontFamily="monospace"
                      >
                        {p.temp}°/{p.fan}%
                      </text>
                    </g>
                  ))}
                </svg>
                <p className="font-mono text-[10px] text-kx-muted">
                  Trascina i punti rossi per personalizzare la curva ventole ({fanMode}).
                </p>
                <div>
                  <div className="flex justify-between text-[11px] text-kx-muted">
                    <span>Power Limit (NVML)</span>
                    <span className="font-mono text-white">{gpuPowerLimit} W</span>
                  </div>
                  <input
                    type="range"
                    min={180}
                    max={350}
                    value={gpuPowerLimit}
                    onChange={(e) => setGpuPowerLimit(Number(e.target.value))}
                    className="mt-1 w-full accent-kx-accent"
                  />
                </div>
              </div>

              {/* Interactive CPU Interrupt Affinity Grid */}
              <div className="space-y-3 rounded-kx border border-kx-border bg-kx-surface p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-white">PCIe MSI &amp; Core Affinity</span>
                    <p className="font-mono text-[10px] text-kx-success">Est. DPC Latency: {liveDpc} ms</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIrqCores([4, 6])}
                    className="inline-flex items-center gap-1 rounded-kx bg-kx-accent px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-kx-accent-hover"
                  >
                    <Sparkles className="h-3 w-3" />
                    Auto Offload Core 0
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 8 }).map((_, core) => {
                    const active = irqCores.includes(core);
                    return (
                      <button
                        key={core}
                        type="button"
                        onClick={() =>
                          setIrqCores((prev) =>
                            prev.includes(core)
                              ? prev.length > 1
                                ? prev.filter((c) => c !== core)
                                : prev
                              : [...prev, core]
                          )
                        }
                        className={`rounded-kx border p-2 text-center font-mono text-xs transition-all ${
                          active
                            ? core === 0
                              ? 'border-kx-warning bg-kx-warning-muted text-kx-warning'
                              : 'border-kx-success bg-kx-success-muted text-kx-success'
                            : 'border-kx-border bg-kx-bg text-kx-muted hover:text-white'
                        }`}
                      >
                        <Cpu className="mx-auto h-3.5 w-3.5" />
                        <span className="mt-1 block text-[10px]">Core {core}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-kx-muted">
                  Click cores or press <strong>Auto Offload Core 0</strong> to move GPU &amp; NIC interrupts away from Core 0.
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: DNS BENCHMARK & GHOST CLEANER */}
          {tab === 'cleaner' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* DNS Benchmark */}
              <div className="space-y-3 rounded-kx border border-kx-border bg-kx-surface p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Globe className="h-4 w-4 text-kx-accent" />
                    Live DNS Benchmark
                  </span>
                  <button
                    type="button"
                    disabled={dnsRunning}
                    onClick={runDnsSim}
                    className="inline-flex items-center gap-1 rounded-kx bg-kx-accent px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    {dnsRunning ? copy.sim.testingDns : copy.sim.runDns}
                  </button>
                </div>

                {dnsResults ? (
                  <div className="space-y-2">
                    {dnsResults.map((d, i) => (
                      <div key={d.ip} className="rounded-kx border border-kx-border bg-kx-bg px-3 py-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-white">
                            {d.name}{' '}
                            {i === 0 && (
                              <span className="ml-1 rounded bg-kx-success-muted px-1.5 py-0.5 font-mono text-[9px] text-kx-success">
                                FASTEST
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-kx-accent">{d.ms} ms</span>
                        </div>
                        <div className="mt-1.5 h-1 w-full rounded-full bg-kx-surface">
                          <div
                            className={`h-full rounded-full ${i === 0 ? 'bg-kx-success' : 'bg-kx-accent/70'}`}
                            style={{ width: `${Math.min(100, d.ms * 4.5)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-kx border border-dashed border-kx-border p-6 text-center text-xs text-kx-muted">
                    Click <strong>Run Benchmark</strong> to test Cloudflare, Google, Quad9 &amp; OpenDNS.
                  </p>
                )}
              </div>

              {/* Whitelisted Cleaner + Ghost Devices */}
              <div className="space-y-3 rounded-kx border border-kx-border bg-kx-surface p-4">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Trash2 className="h-4 w-4 text-kx-accent" />
                  Whitelisted Disk &amp; Ghost Cleaner
                </span>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-kx border border-kx-border bg-kx-bg px-3 py-2">
                    <span className="text-kx-muted">GPU Shaders + FiveM + Temp Cache</span>
                    <span className="font-mono text-white">{cleanedGb ? '0.00 GB' : '4.82 GB'}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-kx border border-kx-border bg-kx-bg px-3 py-2">
                    <span className="text-kx-muted">Disconnected Ghost PnP Devices</span>
                    <span className="font-mono text-kx-warning">{ghostsCount} found</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCleanedGb(4.82)}
                    className="flex-1 rounded-kx bg-kx-accent py-2 text-xs font-semibold text-white hover:bg-kx-accent-hover"
                  >
                    {cleanedGb ? `${cleanedGb} GB OK` : copy.sim.cleanCaches}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGhostsCount(0)}
                    className="flex-1 rounded-kx border border-kx-border-strong bg-kx-bg py-2 text-xs font-medium text-kx-text hover:border-kx-accent"
                  >
                    {ghostsCount === 0 ? '0 Ghosts' : copy.sim.removeGhosts}
                  </button>
                </div>
                <p className="text-[10px] text-kx-success">
                  Prefetch, EventLog, USN Journal &amp; plugged-in devices are never touched.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
