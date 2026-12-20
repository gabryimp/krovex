'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useWebLang } from './LanguageContext';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'https://krovex-api.onrender.com';
const SID_KEY = 'krovex.web.anonSid';

function getSessionId(): string {
  try {
    let sid = sessionStorage.getItem(SID_KEY);
    if (!sid) {
      sid = `w_${Math.random().toString(36).slice(2, 12)}`;
      sessionStorage.setItem(SID_KEY, sid);
    }
    return sid;
  } catch {
    return `w_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function trackWebEvent(
  category: 'page' | 'tweak' | 'preset' | 'feature' | 'download' | 'simulator',
  name: string,
  lang?: string
): void {
  void fetch(`${API_URL}/v1/analytics/event`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ source: 'web', category, name, lang }),
    keepalive: true,
  }).catch(() => {});
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const { lang } = useWebLang();

  useEffect(() => {
    const sid = getSessionId();
    const sendBeat = () => {
      void fetch(`${API_URL}/v1/analytics/heartbeat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ source: 'web', sessionId: sid, page: pathname || '/', lang }),
        keepalive: true,
      }).catch(() => {});
    };

    sendBeat();
    trackWebEvent('page', pathname || '/', lang);
    const id = setInterval(sendBeat, 20_000);
    return () => clearInterval(id);
  }, [pathname, lang]);

  return null;
}
