'use client';

import Link from 'next/link';
import { useWebLang } from './LanguageContext';

export function Footer() {
  const { copy } = useWebLang();

  return (
    <footer className="relative z-10 border-t border-kx-border bg-[#07080A]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 text-xs text-kx-muted sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <img src="/icon.png" alt="Krovex" className="h-7 w-7 rounded-[7px]" />
          <div>
            <p className="font-semibold text-kx-text">KROVEX</p>
            <p className="mt-0.5 text-[11px] text-kx-muted">{copy.footer.tagline}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/#simulator" className="hover:text-kx-text">
            {copy.footer.simulator}
          </Link>
          <Link href="/pricing" className="hover:text-kx-text">
            {copy.footer.pricing}
          </Link>
          <Link href="/download" className="hover:text-kx-text">
            {copy.footer.download}
          </Link>
          <Link href="/docs" className="hover:text-kx-text">
            Docs
          </Link>
          <Link href="/status" className="hover:text-kx-text">
            Status
          </Link>
          <Link href="/account" className="hover:text-kx-text">
            {copy.footer.account}
          </Link>
          <Link href="/legal#terms" className="hover:text-kx-text">
            {copy.footer.terms}
          </Link>
          <Link href="/legal#privacy" className="hover:text-kx-text">
            {copy.footer.privacy}
          </Link>
          <Link href="/legal#refund" className="hover:text-kx-text">
            {copy.footer.refunds}
          </Link>
        </div>
      </div>
    </footer>
  );
}
