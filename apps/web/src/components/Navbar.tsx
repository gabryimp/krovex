'use client';

import Link from 'next/link';
import { Globe } from 'lucide-react';
import { useWebLang, WEB_LANGUAGES, type WebLang } from './LanguageContext';

export function Navbar() {
  const { lang, setLang, copy } = useWebLang();

  return (
    <header className="sticky top-0 z-40 border-b border-kx-border bg-kx-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <img
            src="/icon.png"
            alt="Krovex"
            className="h-7 w-7 rounded-[7px] shadow-[0_0_16px_-3px_rgba(255,75,43,0.45)]"
          />
          <span className="text-sm font-semibold tracking-tight text-kx-text">KROVEX</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-kx-muted md:flex">
          <Link href="/#simulator" className="transition-colors hover:text-kx-text">
            {copy.nav.simulator}
          </Link>
          <Link href="/#features" className="transition-colors hover:text-kx-text">
            {copy.nav.features}
          </Link>
          <Link href="/pricing" className="transition-colors hover:text-kx-text">
            {copy.nav.pricing}
          </Link>
          <Link href="/download" className="transition-colors hover:text-kx-text">
            {copy.nav.download}
          </Link>
          <Link href="/docs" className="transition-colors hover:text-kx-text">
            Docs
          </Link>
          <Link href="/account" className="transition-colors hover:text-kx-text">
            {copy.nav.account}
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-kx border border-kx-border bg-kx-surface px-2 py-1 text-xs text-kx-muted">
            <Globe className="h-3.5 w-3.5 text-kx-accent" />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as WebLang)}
              className="bg-transparent text-xs font-medium text-kx-text focus:outline-none cursor-pointer"
            >
              {WEB_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-kx-surface text-kx-text">
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <Link
            href="/account"
            className="hidden rounded-kx border border-kx-border bg-kx-surface px-3.5 py-2 text-xs font-medium text-kx-text transition-colors hover:border-kx-border-strong hover:bg-kx-surface-hover sm:inline-flex"
          >
            {copy.nav.portal}
          </Link>
          <Link
            href="/download"
            className="rounded-kx bg-kx-accent px-4 py-2 text-xs font-semibold text-white shadow-[0_0_18px_-4px_rgba(255,75,43,0.55)] transition-colors hover:bg-kx-accent-hover"
          >
            {copy.nav.download}
          </Link>
        </div>
      </div>
    </header>
  );
}
