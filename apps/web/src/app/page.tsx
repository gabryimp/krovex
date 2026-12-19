'use client';

import { useCallback, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Download,
  Gauge,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { useWebLang } from '@/components/LanguageContext';
import { KrovexSimulator } from '@/components/landing/KrovexSimulator';
import { AnimatedNumber, Reveal, SpotlightCard } from '@/components/landing/MotionPrimitives';

const PILLAR_ICONS = [ShieldCheck, RotateCcw, Lock] as const;

const SUPPORTED_GAMES = [
  { name: 'FiveM', tag: 'PC-Check Safe', img: '/presets/fivem.jpg', pos: 'object-center' },
  { name: 'CS2', tag: 'Low DPC', img: '/presets/cs2.jpg', pos: 'object-top' },
  { name: 'VALORANT', tag: 'Vanguard Safe', img: '/presets/valorant.jpg', pos: 'object-top' },
  { name: 'Fortnite', tag: '1% Low Boost', img: '/presets/fortnite.jpg', pos: 'object-top' },
  { name: 'Warzone', tag: 'Frame Pacing', img: '/presets/warzone.jpg', pos: 'object-top' },
  { name: 'Minecraft', tag: 'Full Tune', img: '/presets/minecraft.jpg', pos: 'object-center' },
] as const;

const ANTICHEAT_BADGES = [
  'FiveM PC-Check Verified',
  'Riot Vanguard Safe',
  'FACEIT AC Safe',
  'Ricochet Safe',
  'Easy Anti-Cheat',
  'BattlEye Safe',
] as const;

export default function HomePage() {
  const { copy, lang } = useWebLang();
  const isIt = lang === 'it';
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [compareTuned, setCompareTuned] = useState<boolean>(true);

  const handleSpotlight = useCallback((e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--kx-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--kx-y', `${e.clientY - rect.top}px`);
  }, []);

  const beforeAfterMetrics = isIt
    ? [
        {
          label: 'Latenza DPC / Input',
          stockVal: '1.35 ms',
          tunedVal: '0.24 ms',
          stockPct: 86,
          tunedPct: 18,
          delta: '-82%',
        },
        {
          label: 'Stabilità 1% Low FPS',
          stockVal: '118 FPS',
          tunedVal: '164 FPS',
          stockPct: 58,
          tunedPct: 92,
          delta: '+39%',
        },
        {
          label: 'Processi Windows Attivi',
          stockVal: '198',
          tunedVal: '104',
          stockPct: 88,
          tunedPct: 44,
          delta: '-47%',
        },
        {
          label: 'Jitter di Rete (Online)',
          stockVal: '9.4 ms',
          tunedVal: '1.8 ms',
          stockPct: 78,
          tunedPct: 16,
          delta: '-80%',
        },
      ]
    : [
        {
          label: 'DPC / Input Latency',
          stockVal: '1.35 ms',
          tunedVal: '0.24 ms',
          stockPct: 86,
          tunedPct: 18,
          delta: '-82%',
        },
        {
          label: '1% Low FPS Stability',
          stockVal: '118 FPS',
          tunedVal: '164 FPS',
          stockPct: 58,
          tunedPct: 92,
          delta: '+39%',
        },
        {
          label: 'Background Processes',
          stockVal: '198',
          tunedVal: '104',
          stockPct: 88,
          tunedPct: 44,
          delta: '-47%',
        },
        {
          label: 'Network Jitter (Online)',
          stockVal: '9.4 ms',
          tunedVal: '1.8 ms',
          stockPct: 78,
          tunedPct: 16,
          delta: '-80%',
        },
      ];

  return (
    <div
      onMouseMove={handleSpotlight}
      className="relative overflow-hidden"
      style={{
        backgroundImage:
          'radial-gradient(680px circle at var(--kx-x, 50%) var(--kx-y, 10%), rgba(255, 75, 43, 0.14), transparent 56%)',
      }}
    >
      {/* 1. HERO — ESPORTS DARK HARDWARE */}
      <section className="relative mx-auto max-w-6xl px-6 pb-14 pt-16 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-6 -z-10 mx-auto flex h-80 max-w-5xl justify-center gap-4 overflow-hidden opacity-[0.15] blur-2xl"
        >
          <img src="/presets/fivem.jpg" alt="" className="h-full w-1/4 object-cover" />
          <img src="/presets/cs2.jpg" alt="" className="h-full w-1/4 object-cover" />
          <img src="/presets/valorant.jpg" alt="" className="h-full w-1/4 object-cover" />
          <img src="/presets/warzone.jpg" alt="" className="h-full w-1/4 object-cover" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-kx-accent/40 bg-kx-accent-muted/90 px-4 py-1.5 text-xs font-semibold text-kx-accent backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{copy.hero.badge}</span>
        </div>

        <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl sm:leading-[1.06]">
          {copy.hero.title1}{' '}
          <span className="bg-gradient-to-r from-[#FF4B2B] via-[#FF6A45] to-[#FF9B71] bg-clip-text text-transparent">
            {copy.hero.title2}
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-kx-muted sm:text-base">
          {copy.hero.subtitle}
        </p>

        {/* Primary focused CTAs */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <Link
            href="/pricing"
            className="kx-btn-shimmer inline-flex items-center gap-2 rounded-kx bg-kx-accent px-6 py-3.5 text-sm font-bold text-white shadow-[0_0_34px_-4px_rgba(255,75,43,0.8)] transition-all hover:scale-[1.02] hover:bg-kx-accent-hover"
          >
            <Zap className="h-4 w-4 fill-current" />
            {copy.hero.ctaPlans}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="#simulator"
            className="inline-flex items-center gap-2 rounded-kx border border-kx-border-strong bg-kx-surface/90 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:border-kx-accent/60 hover:bg-kx-surface-hover"
          >
            <Play className="h-4 w-4 text-kx-accent" />
            {copy.hero.ctaSimulator}
          </a>
          <Link
            href="/download"
            className="inline-flex items-center gap-2 rounded-kx border border-kx-border bg-kx-bg/80 px-5 py-3.5 text-sm font-medium text-kx-muted transition-colors hover:border-kx-border-strong hover:text-white"
          >
            <Download className="h-4 w-4" />
            {copy.hero.ctaDownload}
          </Link>
        </div>

        {/* 4 Hardware Capability Badges */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          {[copy.hero.stat1, copy.hero.stat2, copy.hero.stat3, copy.hero.stat4].map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#111318]/85 px-3.5 py-1.5 font-mono text-[11px] text-kx-text backdrop-blur-sm"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-kx-success" />
              {s}
            </span>
          ))}
        </div>

        {/* Animated Live Stats Strip */}
        <Reveal delay={120} className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { value: 92, suffix: '+', label: isIt ? 'Tweak Reali Reversibili' : 'Reversible Tweaks' },
            { value: 100, suffix: '%', label: isIt ? 'Anti-Cheat & FiveM Safe' : 'Anti-Cheat & FiveM Safe' },
            { value: 82, prefix: '-', suffix: '%', label: isIt ? 'Latenza DPC Media' : 'Avg. DPC Latency' },
            { value: 6, suffix: '', label: isIt ? 'Lingue Native' : 'Native Languages' },
          ].map((stat) => (
            <SpotlightCard
              key={stat.label}
              className="rounded-xl border border-kx-border bg-kx-surface/75 px-4 py-3.5 text-center backdrop-blur-sm"
            >
              <div className="text-2xl font-extrabold text-white">
                <AnimatedNumber value={stat.value} prefix={stat.prefix} suffix={stat.suffix} />
              </div>
              <div className="mt-1 text-[11px] text-kx-muted">{stat.label}</div>
            </SpotlightCard>
          ))}
        </Reveal>
      </section>

      {/* 2. ANTI-CHEAT & SUPPORTED GAMES STRIP */}
      <section className="border-y border-kx-border/80 bg-[#0A0B0F]/85 py-8 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl space-y-6 px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5">
            {ANTICHEAT_BADGES.map((ac) => (
              <span
                key={ac}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-kx-muted"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-kx-success" />
                {ac}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {SUPPORTED_GAMES.map((g) => (
              <div
                key={g.name}
                className="group relative h-24 overflow-hidden rounded-kx border border-white/10 bg-kx-surface transition-all hover:border-kx-accent/60"
              >
                <img
                  src={g.img}
                  alt={g.name}
                  className={`h-full w-full object-cover ${g.pos} opacity-75 transition-transform duration-500 group-hover:scale-105 group-hover:opacity-95`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                <div className="absolute inset-x-2 bottom-2">
                  <p className="text-xs font-bold text-white">{g.name}</p>
                  <p className="font-mono text-[9px] text-kx-success">{g.tag}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. BEFORE VS AFTER KROVEX (INSTANT VISUAL PROOF) */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-kx-accent">
              <Gauge className="h-3.5 w-3.5" />
              {isIt ? 'Impatto Reale sul Sistema' : 'Real System Impact'}
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-white">
              {isIt ? 'Meno micro-stutter. Risposta istantanea.' : 'Less micro-stutter. Instant response.'}
            </h2>
            <p className="text-sm leading-relaxed text-kx-muted">
              {isIt
                ? 'Windows di fabbrica spreca risorse in telemetria, servizi inutili e risparmio energetico aggressivo. Krovex pulisce la catena di latenza senza mai toccare Defender o i servizi richiesti dagli Anti-Cheat.'
                : 'Stock Windows wastes cycles on background telemetry, idle services, and aggressive power saving. Krovex cleans the latency chain without ever touching Defender or anti-cheat services.'}
            </p>

            {/* Stock vs Tuned Interactive Switch */}
            <div className="inline-flex rounded-kx border border-kx-border-strong bg-kx-surface p-1 text-xs">
              <button
                type="button"
                onClick={() => setCompareTuned(false)}
                className={`rounded px-3.5 py-2 font-semibold transition-colors ${
                  !compareTuned ? 'bg-kx-bg text-white shadow' : 'text-kx-muted hover:text-white'
                }`}
              >
                {isIt ? 'Windows Stock' : 'Stock Windows'}
              </button>
              <button
                type="button"
                onClick={() => setCompareTuned(true)}
                className={`rounded px-3.5 py-2 font-semibold transition-colors ${
                  compareTuned ? 'bg-kx-accent text-white shadow' : 'text-kx-muted hover:text-white'
                }`}
              >
                {isIt ? 'Con Krovex Attivo' : 'With Krovex Tuned'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
            {beforeAfterMetrics.map((m) => (
              <div
                key={m.label}
                className="kx-card-glow rounded-xl border border-white/10 border-t-white/15 bg-[#111318]/95 p-5 backdrop-blur-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-kx-muted">{m.label}</span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                      compareTuned
                        ? 'bg-kx-success-muted text-kx-success'
                        : 'bg-kx-bg text-kx-subtle'
                    }`}
                  >
                    {compareTuned ? m.delta : 'STOCK'}
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white">
                  {compareTuned ? m.tunedVal : m.stockVal}
                </p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-kx-bg">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      compareTuned
                        ? 'bg-gradient-to-r from-[#FF4B2B] to-[#3DDC84]'
                        : 'bg-kx-border-strong'
                    }`}
                    style={{ width: `${compareTuned ? m.tunedPct : m.stockPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. LIVE INTERACTIVE KROVEX SOFTWARE SIMULATOR */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="mb-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-widest text-kx-accent">
            {isIt ? 'Testalo prima di scaricarlo' : 'Test it before you download'}
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {isIt ? 'Simulatore Krovex Desktop in diretta' : 'Live Krovex Desktop Simulator'}
          </h2>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-kx-muted">
            <span className="rounded-full border border-kx-border bg-kx-surface px-3 py-1">
              {isIt ? '1. Prova AI Auto-Config' : '1. Run AI Auto-Config'}
            </span>
            <span className="rounded-full border border-kx-border bg-kx-surface px-3 py-1">
              {isIt ? '2. Testa FiveM PC-Check Guard' : '2. Test FiveM PC-Check Guard'}
            </span>
            <span className="rounded-full border border-kx-border bg-kx-surface px-3 py-1">
              {isIt ? '3. Muovi Curva Ventole & Core Affinity' : '3. Adjust Fan Curve & Core Affinity'}
            </span>
          </div>
        </div>
        <KrovexSimulator />
      </section>

      {/* 5. HOW IT WORKS IN 3 STEPS */}
      <section className="border-t border-kx-border bg-[#0A0B0F]/85 py-20 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 text-center">
            <p className="font-mono text-[11px] uppercase tracking-widest text-kx-accent">
              {isIt ? 'Setup in 2 minuti' : '2-Minute Setup'}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {isIt ? 'Come funziona Krovex' : 'How Krovex works'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {(isIt
              ? [
                  {
                    step: '01',
                    title: 'Account & Chiave Monouso',
                    desc: 'Registrati, riscatta la tua licenza su /account e scarica l’installer Windows verificato SHA-256.',
                  },
                  {
                    step: '02',
                    title: 'AI Auto-Config o Preset Giochi',
                    desc: 'Rileva CPU, GPU e giochi installati. Con FiveM attivo impone sempre la modalità sicura PC-Check.',
                  },
                  {
                    step: '03',
                    title: 'Gioca al top, Rollback 1-Click',
                    desc: 'Backup cifrato DPAPI + Punto di Ripristino automatico prima di ogni modifica.',
                  },
                ]
              : [
                  {
                    step: '01',
                    title: 'Account & Single-Use Key',
                    desc: 'Sign up, redeem your license on /account, and download the SHA-256 verified Windows installer.',
                  },
                  {
                    step: '02',
                    title: 'AI Auto-Config or Game Presets',
                    desc: 'Detects your CPU, GPU, and games. FiveM automatically enforces PC-Check Safe Mode.',
                  },
                  {
                    step: '03',
                    title: 'Play Faster, 1-Click Rollback',
                    desc: 'Encrypted DPAPI backup + automatic System Restore Point before every change.',
                  },
                ]
            ).map((item) => (
              <div
                key={item.step}
                className="kx-card-glow rounded-xl border border-white/10 border-t-white/15 bg-[#111318]/90 p-6"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-kx bg-kx-accent-muted font-mono text-xs font-bold text-kx-accent">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-kx-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. ENGINEERING & ANTI-CHEAT SAFETY PILLARS */}
      <section id="features" className="border-y border-kx-border bg-[#07080B]/90 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-kx-accent">
                <Terminal className="h-3.5 w-3.5" />
                {copy.pillars.kicker}
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {copy.pillars.title}
              </h2>
            </div>
            <Link href="/download" className="text-xs font-semibold text-kx-accent hover:underline">
              {copy.pillars.link}
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {copy.pillars.items.map((item, idx) => {
              const Icon = PILLAR_ICONS[idx] ?? ShieldCheck;
              return (
                <div
                  key={item.title}
                  className="kx-card-glow rounded-xl border border-white/10 border-t-white/15 bg-[#111318]/90 p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-kx border border-kx-accent/35 bg-kx-accent-muted text-kx-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-kx-muted">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-6 py-20">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {copy.faq.title}
          </h2>
          <p className="mt-2 text-xs text-kx-muted">{copy.faq.subtitle}</p>
        </div>

        <div className="space-y-3">
          {copy.faq.items.map((item, i) => {
            const open = openFaq === i;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-xl border border-white/10 bg-[#111318]/90"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? -1 : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-white hover:bg-kx-surface-hover"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-kx-muted transition-transform ${
                      open ? 'rotate-180 text-kx-accent' : ''
                    }`}
                  />
                </button>
                {open && (
                  <div className="border-t border-kx-border/60 px-5 py-4 text-xs leading-relaxed text-kx-muted">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. FINAL HIGH-CONVERSION CTA */}
      <section className="mx-auto max-w-5xl px-6 pb-24">
        <div className="relative overflow-hidden rounded-2xl border border-kx-accent/40 bg-gradient-to-br from-[#191114] via-[#111318] to-[#0B0D12] p-10 text-center shadow-[0_0_60px_-18px_rgba(255,75,43,0.45)]">
          <Cpu className="mx-auto h-9 w-9 text-kx-accent" />
          <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {isIt ? 'Pronto a sbloccare il vero potenziale del tuo PC?' : 'Ready to unlock your PC’s real performance?'}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-kx-muted sm:text-sm">
            {isIt
              ? '92 tweak reversibili, AI Auto-Config, FiveM PC-Check Guard e supporto dedicato. Installi in 60 secondi.'
              : '92 reversible tweaks, AI Auto-Config, FiveM PC-Check Guard, and dedicated support. Ready in 60 seconds.'}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/pricing"
              className="kx-btn-shimmer inline-flex items-center gap-2 rounded-kx bg-kx-accent px-6 py-3 text-sm font-bold text-white shadow-[0_0_30px_-4px_rgba(255,75,43,0.8)] hover:bg-kx-accent-hover"
            >
              {copy.hero.ctaPlans}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/download"
              className="inline-flex items-center gap-2 rounded-kx border border-white/15 bg-kx-bg/80 px-6 py-3 text-sm font-semibold text-white hover:border-kx-accent/60"
            >
              <Download className="h-4 w-4" />
              {copy.hero.ctaDownload}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
