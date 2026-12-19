'use client';

import { useState } from 'react';
import { CheckCircle2, CreditCard, RotateCcw, ShieldCheck, Sparkles, Tag } from 'lucide-react';
import { useWebLang } from '@/components/LanguageContext';

interface Plan {
  id: 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'LIFETIME';
  nameIt: string;
  nameEn: string;
  priceEur: number;
  periodIt: string;
  periodEn: string;
  saveBadgeIt?: string;
  saveBadgeEn?: string;
  featuresIt: string[];
  featuresEn: string[];
}

const PLANS: Plan[] = [
  {
    id: 'MONTHLY',
    nameIt: 'Mensile',
    nameEn: 'Monthly',
    priceEur: 4.99,
    periodIt: '/ mese',
    periodEn: '/ month',
    featuresIt: [
      'Tutti i 92 tweak reversibili Windows',
      'AI Auto-Config & FiveM PC-Check Guard',
      'Smart Boost, Cleaner & Ghost Devices',
      '1 PC collegato (reset HWID ogni 30gg)',
    ],
    featuresEn: [
      'All 92 reversible Windows tweaks',
      'AI Auto-Config & FiveM PC-Check Guard',
      'Smart Boost, Cleaner & Ghost Devices',
      '1 bound PC (HWID reset every 30 days)',
    ],
  },
  {
    id: 'QUARTERLY',
    nameIt: 'Trimestrale',
    nameEn: 'Quarterly',
    priceEur: 12.99,
    periodIt: '/ 3 mesi',
    periodEn: '/ 3 months',
    saveBadgeIt: 'RISPARMI 13%',
    saveBadgeEn: 'SAVE 13%',
    featuresIt: [
      'Tutto quello del piano Mensile',
      'Hardware Tuning (GPU, Ventole, MSI)',
      'Cloud Remote Control da telefono',
      'Supporto prioritario su Discord',
    ],
    featuresEn: [
      'Everything in Monthly',
      'Hardware Tuning (GPU, Fan Curve, MSI)',
      'Cloud Remote Control from phone',
      'Priority Discord support',
    ],
  },
  {
    id: 'YEARLY',
    nameIt: 'Annuale',
    nameEn: 'Yearly',
    priceEur: 39.99,
    periodIt: '/ anno',
    periodEn: '/ year',
    saveBadgeIt: 'PIÙ SCELTO · -33%',
    saveBadgeEn: 'MOST POPULAR · -33%',
    featuresIt: [
      'Tutto quello del piano Trimestrale',
      'Krovex Route (WireGuard) incluso',
      'Assistenza remota 15 min opt-in',
      'Tutti gli aggiornamenti per 12 mesi',
    ],
    featuresEn: [
      'Everything in Quarterly',
      'Krovex Route (WireGuard) included',
      '15-min opt-in remote staff support',
      'All updates for 12 months',
    ],
  },
  {
    id: 'LIFETIME',
    nameIt: 'Lifetime',
    nameEn: 'Lifetime',
    priceEur: 79.99,
    periodIt: 'pagamento unico',
    periodEn: 'one-time',
    saveBadgeIt: 'PER SEMPRE',
    saveBadgeEn: 'FOREVER',
    featuresIt: [
      'Nessun abbonamento o rinnovo',
      'Tutti i moduli presenti e futuri',
      'AI Auto-Config + Tuning + Cloud Remote',
      '1 slot PC (reset HWID self-service)',
    ],
    featuresEn: [
      'Zero recurring subscription',
      'All current & future core modules',
      'AI Auto-Config + Tuning + Cloud Remote',
      '1 PC slot (self-service HWID reset)',
    ],
  },
];

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'https://krovex-api.onrender.com';
const DISCORD_INVITE_URL = process.env['NEXT_PUBLIC_DISCORD_INVITE_URL'] ?? '';

export default function PricingPage() {
  const { copy, lang } = useWebLang();
  const isIt = lang === 'it';

  const [coupon, setCoupon] = useState('');
  const [discountPct, setDiscountPct] = useState(0);
  const [couponCreator, setCouponCreator] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);

  const applyCoupon = async () => {
    const code = coupon.trim().toUpperCase();
    if (!code) return;
    setCheckingCoupon(true);
    setCouponError(null);
    try {
      const res = await fetch(`${API_URL}/v1/coupons/validate?code=${encodeURIComponent(code)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          valid?: boolean;
          percentOff?: number;
          creatorName?: string;
        };
        if (data.valid && data.percentOff) {
          setDiscountPct(data.percentOff);
          setCouponCreator(data.creatorName ?? null);
        } else {
          setDiscountPct(0);
          setCouponCreator(null);
          setCouponError(copy.pricing.couponInvalid);
        }
        return;
      }
    } catch {
      // offline fallback only when API is unreachable
      if (code === 'KROVEX10' || code === 'LAUNCH15' || code === 'BETA20') {
        setDiscountPct(code === 'BETA20' ? 20 : code === 'LAUNCH15' ? 15 : 10);
        setCouponCreator('Krovex Launch');
        return;
      }
    } finally {
      setCheckingCoupon(false);
    }

    setDiscountPct(0);
    setCouponCreator(null);
    setCouponError(copy.pricing.couponInvalid);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-6 py-16">
      {/* Header + Coupon Bar */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-kx-accent/40 bg-kx-accent-muted px-3 py-1 font-mono text-[11px] font-semibold text-kx-accent">
            <Sparkles className="h-3 w-3" />
            {isIt ? 'ATTIVAZIONE ISTANTANEA · CHIAVE MONOUSO' : 'INSTANT ACTIVATION · SINGLE-USE KEY'}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {copy.pricing.title}
          </h1>
          <p className="mt-2 text-sm text-kx-muted">{copy.pricing.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kx-muted" />
            <input
              type="text"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
              placeholder={copy.pricing.couponPlaceholder}
              className="h-10 rounded-kx border border-white/10 bg-[#111318] pl-8 pr-3 font-mono text-xs uppercase text-white placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={checkingCoupon}
            onClick={() => void applyCoupon()}
            className="h-10 rounded-kx border border-kx-border-strong bg-kx-surface-elevated px-4 text-xs font-semibold text-white hover:border-kx-accent disabled:opacity-50"
          >
            {checkingCoupon ? '...' : copy.pricing.apply}
          </button>
        </div>
      </div>

      {discountPct > 0 && (
        <div className="inline-flex items-center gap-2 rounded-kx border border-kx-success/40 bg-kx-success-muted px-4 py-2 text-xs font-semibold text-kx-success">
          {copy.pricing.couponApplied.replace('{{pct}}', String(discountPct))}
          {couponCreator ? ` · ${couponCreator}` : ''}
        </div>
      )}
      {couponError && (
        <div className="inline-flex items-center gap-2 rounded-kx border border-kx-danger/40 bg-kx-danger-muted px-4 py-2 text-xs text-kx-danger">
          {couponError}
        </div>
      )}

      {/* 4 Hardware Pricing Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((plan) => {
          const finalPrice = Number((plan.priceEur * (1 - discountPct / 100)).toFixed(2));
          const highlight = plan.id === 'YEARLY';
          const isLifetime = plan.id === 'LIFETIME';
          const name = isIt ? plan.nameIt : plan.nameEn;
          const period = isIt ? plan.periodIt : plan.periodEn;
          const badge = isIt ? plan.saveBadgeIt : plan.saveBadgeEn;
          const features = isIt ? plan.featuresIt : plan.featuresEn;

          return (
            <div
              key={plan.id}
              className={`kx-card-glow relative flex flex-col justify-between rounded-2xl border p-6 backdrop-blur-sm ${
                highlight
                  ? 'border-kx-accent/70 bg-gradient-to-b from-[#1A1112] to-[#111318] shadow-[0_0_40px_-10px_rgba(255,75,43,0.45)]'
                  : isLifetime
                    ? 'border-white/20 border-t-kx-success/40 bg-[#12151C]'
                    : 'border-white/10 border-t-white/15 bg-[#111318]/90'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-white">{name}</h2>
                  {badge && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[9px] font-bold ${
                        highlight
                          ? 'bg-kx-accent text-white'
                          : isLifetime
                            ? 'bg-kx-success-muted text-kx-success'
                            : 'bg-kx-bg text-kx-muted'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </div>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-extrabold text-white">€{finalPrice}</span>
                  <span className="text-xs text-kx-muted">{period}</span>
                </div>
                {discountPct > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-kx-subtle line-through">€{plan.priceEur}</p>
                )}

                <ul className="mt-6 space-y-2.5 text-xs text-kx-muted">
                  {features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kx-success" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPlan(plan)}
                className={`mt-7 w-full rounded-kx py-2.5 text-xs font-bold transition-all ${
                  highlight
                    ? 'kx-btn-shimmer bg-kx-accent text-white shadow-[0_0_24px_-4px_rgba(255,75,43,0.75)] hover:bg-kx-accent-hover'
                    : 'border border-white/15 bg-kx-bg text-white hover:border-kx-accent hover:bg-kx-surface-hover'
                }`}
              >
                {copy.pricing.choosePlan.replace('{{name}}', name)}
              </button>
            </div>
          );
        })}
      </div>

      {selectedPlan && (
        <div className="rounded-xl border border-kx-accent/45 bg-[#141720] p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-white">
                {isIt ? 'Acquista su Discord — ' : 'Buy on Discord — '}
                {isIt ? selectedPlan.nameIt : selectedPlan.nameEn} (€
                {Number((selectedPlan.priceEur * (1 - discountPct / 100)).toFixed(2))})
              </p>
              <p className="text-kx-muted">
                {isIt
                  ? 'Le vendite avvengono direttamente sul nostro server Discord ufficiale. Apri un ticket nella sezione Acquisto e ricevi subito la tua chiave personale KRVX-... dallo staff!'
                  : 'Sales are handled directly on our official Discord server. Open a ticket in the Purchase section and receive your personal KRVX-... key directly from our staff!'}
              </p>
              {discountPct > 0 && coupon.trim() && (
                <p className="font-mono text-[11px] text-kx-success">
                  {isIt
                    ? `Ricorda di citare il codice sconto ${coupon.trim().toUpperCase()} (-${discountPct}%) nel ticket.`
                    : `Mention coupon code ${coupon.trim().toUpperCase()} (-${discountPct}%) in your ticket.`}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {DISCORD_INVITE_URL && (
                <a
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="kx-btn-shimmer inline-flex items-center rounded-kx bg-[#5865F2] px-4 py-2 text-xs font-bold text-white hover:bg-[#4752C4]"
                >
                  {isIt ? 'Apri Discord & Compra' : 'Join Discord & Buy'}
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded-kx border border-kx-border px-3 py-2 text-kx-muted hover:text-white"
              >
                {isIt ? 'Chiudi' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3 Commercial Trust Guarantees */}
      <div className="grid grid-cols-1 gap-4 pt-4 md:grid-cols-3">
        {[
          {
            icon: CreditCard,
            title: isIt ? 'Acquisto Rapido su Discord' : 'Fast Discord Checkout',
            desc: isIt
              ? 'Apri un ticket sul server Discord ufficiale, scegli il piano e ricevi la tua chiave monouso KRVX-... direttamente dallo staff.'
              : 'Open a ticket on our official Discord server, pick your plan, and receive your single-use KRVX-... key directly from staff.',
          },
          {
            icon: ShieldCheck,
            title: isIt ? '100% Anti-Cheat Safe' : '100% Anti-Cheat Safe',
            desc: isIt
              ? 'Zero driver kernel non firmati, zero DLL injection. Protegge sempre Windows Defender e gli 11 servizi FiveM.'
              : 'Zero unsigned kernel drivers, zero DLL injection. Always preserves Windows Defender and FiveM services.',
          },
          {
            icon: RotateCcw,
            title: isIt ? 'Reversibile al 100%' : '100% Reversible',
            desc: isIt
              ? 'Backup DPAPI cifrato + Punto di Ripristino Windows prima di ogni modifica. Torni a stock con 1 click.'
              : 'Encrypted DPAPI backup + Windows Restore Point before every change. Revert to stock in 1 click.',
          },
        ].map((g) => {
          const Icon = g.icon;
          return (
            <div
              key={g.title}
              className="rounded-xl border border-white/10 bg-[#111318]/85 p-5"
            >
              <Icon className="h-5 w-5 text-kx-accent" />
              <h3 className="mt-3 text-sm font-bold text-white">{g.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-kx-muted">{g.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
