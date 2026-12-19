import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Verifies Paddle's `Paddle-Signature: ts=<unix>;h1=<hex>` header
 * using HMAC-SHA256 over `${ts}:${rawBody}` with replay window protection.
 */
export function verifyPaddleSignature(
  signatureHeader: string | undefined,
  rawBody: string,
  webhookSecret: string,
  maxAgeSeconds = 300
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = Object.fromEntries(
    signatureHeader
      .split(';')
      .map((kv) => kv.trim().split('='))
      .filter((pair): pair is [string, string] => pair.length === 2)
  );

  const ts = parts['ts'];
  const h1 = parts['h1'];
  if (!ts || !h1) return false;

  const tsNum = Number.parseInt(ts, 10);
  if (!Number.isFinite(tsNum)) return false;

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > maxAgeSeconds) return false;

  const expectedHex = createHmac('sha256', webhookSecret)
    .update(`${ts}:${rawBody}`)
    .digest('hex');

  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(h1, 'hex');
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}
