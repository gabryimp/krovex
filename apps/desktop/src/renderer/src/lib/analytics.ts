const API_URL =
  (import.meta.env?.['VITE_KROVEX_API_URL'] as string | undefined) ?? 'https://krovex-api.onrender.com';

const DESKTOP_SID = `d_${Math.random().toString(36).slice(2, 12)}`;

export function sendDesktopHeartbeat(page: string, lang: string): void {
  void fetch(`${API_URL}/v1/analytics/heartbeat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ source: 'desktop', sessionId: DESKTOP_SID, page, lang }),
  }).catch(() => {
    // Offline or API unreachable — ignore silently
  });
}

export function trackDesktopEvent(
  category: 'page' | 'tweak' | 'preset' | 'feature',
  name: string,
  lang?: string
): void {
  void fetch(`${API_URL}/v1/analytics/event`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ source: 'desktop', category, name, lang }),
  }).catch(() => {
    // Offline or API unreachable — ignore silently
  });
}
