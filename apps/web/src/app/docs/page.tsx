'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Download,
  FileText,
  Filter,
  LifeBuoy,
  Network,
  Printer,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import {
  CHAPTER_META,
  GUIDE_SECTIONS,
  type BoardVendor,
  type GuideSection,
  type TweakDocEntry,
} from '@/lib/docs-catalog';
import tweaksRaw from '@/lib/tweaks-docs-data.json';

type ChapterId = GuideSection['chapter'] | 'tweaks';

const TWEAKS_DATA = tweaksRaw as TweakDocEntry[];

const CHAPTER_ICONS: Record<ChapterId, typeof BookOpen> = {
  intro: ShieldCheck,
  bios: Cpu,
  tuning: SlidersHorizontal,
  network: Network,
  tutorials: Sparkles,
  tweaks: FileText,
  troubleshooting: LifeBuoy,
  glossary: Wrench,
};

const RISK_STYLES: Record<string, string> = {
  safe: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  moderate: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  advanced: 'border-red-500/35 bg-red-500/10 text-red-300',
};

const RISK_LABELS: Record<string, string> = {
  safe: 'Sicuro',
  moderate: 'Moderato',
  advanced: 'Avanzato',
};

const CATEGORY_LABELS: Record<string, string> = {
  performance: 'Performance',
  network: 'Rete',
  privacy: 'Privacy',
};

export default function DocsPage() {
  const [activeChapter, setActiveChapter] = useState<ChapterId>('intro');
  const [search, setSearch] = useState('');
  const [boardVendor, setBoardVendor] = useState<BoardVendor>('ASUS');
  const [tweakCategory, setTweakCategory] = useState<'all' | 'performance' | 'network' | 'privacy'>('all');
  const [tweakRisk, setTweakRisk] = useState<'all' | 'safe' | 'moderate' | 'advanced'>('all');
  const [onlyRecommended, setOnlyRecommended] = useState(false);
  const [checkedGuides, setCheckedGuides] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem('krovex_docs_bios_checklist_v1');
      if (raw) setCheckedGuides(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      // ignore
    }
  }, []);

  const toggleGuideCheck = (id: string) => {
    setCheckedGuides((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem('krovex_docs_bios_checklist_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const totalPages = GUIDE_SECTIONS.length + TWEAKS_DATA.length;

  const chapterCounts = useMemo(() => {
    const map: Record<ChapterId, number> = {
      intro: 0,
      bios: 0,
      tuning: 0,
      network: 0,
      tutorials: 0,
      tweaks: TWEAKS_DATA.length,
      troubleshooting: 0,
      glossary: 0,
    };
    for (const s of GUIDE_SECTIONS) map[s.chapter] += 1;
    return map;
  }, []);

  const query = search.trim().toLowerCase();

  const filteredGuides = useMemo(() => {
    return GUIDE_SECTIONS.filter((s) => {
      if (!query && s.chapter !== activeChapter) return false;
      if (!query) return true;
      return (
        s.title.toLowerCase().includes(query) ||
        s.summary.toLowerCase().includes(query) ||
        s.badge.toLowerCase().includes(query) ||
        s.bullets.some((b) => b.toLowerCase().includes(query))
      );
    });
  }, [activeChapter, query]);

  const filteredTweaks = useMemo(() => {
    return TWEAKS_DATA.filter((t) => {
      if (tweakCategory !== 'all' && t.category !== tweakCategory) return false;
      if (tweakRisk !== 'all' && t.risk !== tweakRisk) return false;
      if (onlyRecommended && !t.recommended) return false;
      if (!query) return true;
      return (
        t.title.toLowerCase().includes(query) ||
        t.id.toLowerCase().includes(query) ||
        t.description.toLowerCase().includes(query) ||
        t.notes.toLowerCase().includes(query)
      );
    });
  }, [onlyRecommended, query, tweakCategory, tweakRisk]);

  const activeIdx = CHAPTER_META.findIndex((c) => c.id === activeChapter);
  const prevChapter = activeIdx > 0 ? CHAPTER_META[activeIdx - 1] : null;
  const nextChapter = activeIdx < CHAPTER_META.length - 1 ? CHAPTER_META[activeIdx + 1] : null;

  const showGuides = query ? filteredGuides.length > 0 : activeChapter !== 'tweaks';
  const showTweaks = query ? filteredTweaks.length > 0 : activeChapter === 'tweaks';

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-5 rounded-2xl border border-kx-border bg-kx-surface/90 p-6 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-kx-accent/35 bg-kx-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-kx-accent">
            <BookOpen className="h-3.5 w-3.5" />
            Krovex Docs · Area Clienti
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Mega Guida Completa: {totalPages} Schede, BIOS &amp; Tutorial
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-kx-muted">
            Manuale operativo completo con tutti i{' '}
            <strong className="text-kx-text">{TWEAKS_DATA.length} tweak reali</strong> di Krovex,
            guida BIOS/UEFI per ASUS/MSI/Gigabyte/ASRock, tuning GPU/ventole, rete gaming e tutorial
            step-by-step.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-kx border border-kx-border bg-kx-bg px-3.5 py-2 text-xs font-medium text-kx-text transition-colors hover:border-kx-border-strong hover:bg-kx-surface-hover"
          >
            <Printer className="h-3.5 w-3.5 text-kx-accent" />
            Stampa / PDF
          </button>
          <Link
            href="/account"
            className="inline-flex items-center gap-2 rounded-kx border border-kx-border bg-kx-bg px-3.5 py-2 text-xs font-medium text-kx-text transition-colors hover:border-kx-border-strong hover:bg-kx-surface-hover"
          >
            <User className="h-3.5 w-3.5" />
            Area Clienti
          </Link>
          <Link
            href="/download"
            className="inline-flex items-center gap-2 rounded-kx bg-kx-accent px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-kx-accent-hover"
          >
            <Download className="h-3.5 w-3.5" />
            Download App
          </Link>
        </div>
      </div>

      {/* Search bar */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-kx-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca tra tutte le 145 schede (es. XMP, ReBAR, FiveM, MMCSS, DNS, Nagle)..."
            className="w-full rounded-kx border border-kx-border bg-kx-surface py-2.5 pl-9 pr-3 text-sm text-kx-text placeholder:text-kx-muted/70 focus:border-kx-accent focus:outline-none"
          />
        </div>
        {query && (
          <div className="flex items-center gap-2 text-xs text-kx-muted">
            <span>
              Risultati: <strong className="text-white">{filteredGuides.length + filteredTweaks.length}</strong>
            </span>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="rounded-kx border border-kx-border px-2 py-1 text-kx-text hover:bg-kx-surface-hover"
            >
              Azzera
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[270px_1fr]">
        {/* Sidebar Table of Contents */}
        <aside className="space-y-2 lg:sticky lg:top-20 lg:self-start print:hidden">
          <div className="rounded-xl border border-kx-border bg-kx-surface/85 p-3">
            <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-kx-muted">
              Indice Capitoli ({totalPages} schede)
            </div>
            <nav className="space-y-1">
              {CHAPTER_META.map((ch) => {
                const Icon = CHAPTER_ICONS[ch.id];
                const active = !query && activeChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setActiveChapter(ch.id);
                    }}
                    className={`flex w-full items-center justify-between rounded-kx px-2.5 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border border-kx-accent/40 bg-kx-accent/15 font-semibold text-white'
                        : 'border border-transparent text-kx-muted hover:bg-kx-surface-hover hover:text-kx-text'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-kx-accent' : ''}`} />
                      <span className="truncate">{ch.label}</span>
                    </span>
                    <span className="ml-2 rounded bg-kx-bg px-1.5 py-0.5 font-mono text-[10px] text-kx-muted">
                      {chapterCounts[ch.id]}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="rounded-xl border border-kx-border bg-kx-surface/75 p-4 text-xs text-kx-muted">
            <p className="font-semibold text-kx-text">Hai bisogno di supporto?</p>
            <p className="mt-1">
              Apri un ticket dall’Area Clienti oppure sul nostro server Discord ufficiale.
            </p>
            <Link
              href="/account"
              className="mt-2.5 inline-flex items-center gap-1 font-medium text-kx-accent hover:underline"
            >
              Vai ai Ticket <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 space-y-6">
          {/* Active Chapter Header */}
          {!query && (
            <div className="rounded-xl border border-kx-border bg-kx-surface/80 p-5">
              <h2 className="text-xl font-bold text-white">
                {CHAPTER_META[activeIdx]?.label}
              </h2>
              <p className="mt-1 text-sm text-kx-muted">
                {CHAPTER_META[activeIdx]?.shortDesc}
              </p>

              {/* Motherboard vendor picker for BIOS chapter */}
              {activeChapter === 'bios' && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-kx-muted">Scheda madre:</span>
                  {(['ASUS', 'MSI', 'Gigabyte', 'ASRock'] as BoardVendor[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setBoardVendor(v)}
                      className={`rounded-kx px-3 py-1 text-xs font-medium transition-colors ${
                        boardVendor === v
                          ? 'bg-kx-accent text-white'
                          : 'border border-kx-border bg-kx-bg text-kx-muted hover:text-kx-text'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Guide Sections */}
          {showGuides && (
            <div className="space-y-4">
              {filteredGuides.map((sec) => (
                <article
                  key={sec.id}
                  id={sec.id}
                  className={`rounded-xl border p-5 transition-colors ${
                    sec.chapter === 'bios' && checkedGuides[sec.id]
                      ? 'border-emerald-500/35 bg-emerald-500/[0.05]'
                      : 'border-kx-border bg-kx-surface/90'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-kx-accent/35 bg-kx-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-kx-accent">
                        {sec.badge}
                      </span>
                      <span className="font-mono text-[11px] text-kx-muted">{sec.readTime}</span>
                    </div>
                    {sec.chapter === 'bios' && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-kx-border bg-kx-bg px-2 py-0.5 text-[11px] text-kx-text print:hidden">
                        <input
                          type="checkbox"
                          checked={Boolean(checkedGuides[sec.id])}
                          onChange={() => toggleGuideCheck(sec.id)}
                          className="accent-[#FF4B2B]"
                        />
                        {checkedGuides[sec.id] ? 'Fatto' : 'Segna come fatto'}
                      </label>
                    )}
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-white">{sec.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-kx-muted">{sec.summary}</p>

                  {sec.vendorPaths && (
                    <div className="mt-3 rounded-kx border border-kx-border bg-kx-bg/90 px-3 py-2 font-mono text-xs text-kx-text">
                      <span className="mr-2 font-semibold text-kx-accent">{boardVendor}:</span>
                      {sec.vendorPaths[boardVendor]}
                    </div>
                  )}

                  <ul className="mt-3 space-y-1.5 text-sm text-kx-text/90">
                    {sec.bullets.map((b, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  {sec.codeBlock && (
                    <pre className="mt-3 overflow-x-auto rounded-kx border border-kx-border bg-[#07080A] p-3 font-mono text-xs text-emerald-300">
                      {sec.codeBlock}
                    </pre>
                  )}

                  {sec.warning && (
                    <div className="mt-3 flex items-start gap-2 rounded-kx border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <span>{sec.warning}</span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {/* 100 Tweaks Catalog */}
          {showTweaks && (
            <div className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-kx-border bg-kx-surface/80 p-3 print:hidden">
                <Filter className="h-4 w-4 text-kx-muted" />
                {(['all', 'performance', 'network', 'privacy'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTweakCategory(cat)}
                    className={`rounded-kx px-2.5 py-1 text-xs font-medium transition-colors ${
                      tweakCategory === cat
                        ? 'bg-kx-accent text-white'
                        : 'border border-kx-border bg-kx-bg text-kx-muted hover:text-kx-text'
                    }`}
                  >
                    {cat === 'all' ? `Tutti (${TWEAKS_DATA.length})` : CATEGORY_LABELS[cat]}
                  </button>
                ))}

                <select
                  aria-label="Filtra per rischio"
                  value={tweakRisk}
                  onChange={(e) => setTweakRisk(e.target.value as typeof tweakRisk)}
                  className="rounded-kx border border-kx-border bg-kx-bg px-2.5 py-1 text-xs text-kx-text focus:outline-none"
                >
                  <option value="all">Tutti i rischi</option>
                  <option value="safe">Solo Sicuri</option>
                  <option value="moderate">Solo Moderati</option>
                  <option value="advanced">Solo Avanzati</option>
                </select>

                <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-xs text-kx-muted">
                  <input
                    type="checkbox"
                    checked={onlyRecommended}
                    onChange={(e) => setOnlyRecommended(e.target.checked)}
                    className="accent-[#FF4B2B]"
                  />
                  Solo consigliati
                </label>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {filteredTweaks.map((t, idx) => (
                  <article
                    key={t.id}
                    className="flex flex-col rounded-xl border border-kx-border bg-kx-surface/90 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-kx-muted">
                        #{String(idx + 1).padStart(3, '0')} · {t.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {t.recommended && (
                          <span className="rounded border border-kx-accent/35 bg-kx-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-kx-accent">
                            Consigliato
                          </span>
                        )}
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            RISK_STYLES[t.risk] ?? RISK_STYLES['safe']
                          }`}
                        >
                          {RISK_LABELS[t.risk] ?? t.risk}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-2 text-sm font-bold text-white">{t.title}</h3>
                    <p className="mt-1 flex-1 text-xs leading-relaxed text-kx-muted">
                      {t.description}
                    </p>

                    {t.notes && (
                      <p className="mt-2 rounded border border-kx-border/70 bg-kx-bg/70 px-2.5 py-1.5 text-[11px] text-amber-200/90">
                        {t.notes}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-kx-border/60 pt-2.5 font-mono text-[10px] text-kx-muted">
                      <span className="rounded bg-kx-bg px-1.5 py-0.5">
                        {CATEGORY_LABELS[t.category] ?? t.category}
                      </span>
                      <span className="rounded bg-kx-bg px-1.5 py-0.5">
                        {t.stepCount} step ({t.stepTypes.join(', ') || 'system'})
                      </span>
                      {t.requiresReboot && (
                        <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                          Riavvio richiesto
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Empty state */}
          {query && filteredGuides.length === 0 && filteredTweaks.length === 0 && (
            <div className="rounded-xl border border-kx-border bg-kx-surface/80 p-10 text-center text-sm text-kx-muted">
              Nessun risultato per <strong className="text-white">&ldquo;{search}&rdquo;</strong>.
              Prova con parole chiave come <code className="text-kx-accent">XMP</code>,{' '}
              <code className="text-kx-accent">ReBAR</code>,{' '}
              <code className="text-kx-accent">FiveM</code> o{' '}
              <code className="text-kx-accent">DNS</code>.
            </div>
          )}

          {/* Prev / Next Chapter Pagination */}
          {!query && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-kx-border pt-5 print:hidden">
              {prevChapter ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveChapter(prevChapter.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 rounded-kx border border-kx-border bg-kx-surface px-4 py-2 text-xs font-medium text-kx-text hover:bg-kx-surface-hover"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {prevChapter.label}
                </button>
              ) : (
                <span />
              )}

              {nextChapter && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveChapter(nextChapter.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 rounded-kx bg-kx-accent px-4 py-2 text-xs font-semibold text-white hover:bg-kx-accent-hover"
                >
                  {nextChapter.label}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
