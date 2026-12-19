import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';

// Unambiguous Crockford-like alphabet (32 chars: no 0, O, 1, I, L)
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function computeChecksum(body14: string): string {
  const digest = createHash('sha256').update(`krovex-key-v1:${body14}`).digest();
  const c1 = ALPHABET[digest[0]! % ALPHABET.length]!;
  const c2 = ALPHABET[digest[1]! % ALPHABET.length]!;
  return `${c1}${c2}`;
}

export function generateLicenseKey(): string {
  const bytes = randomBytes(14);
  let body = '';
  for (let i = 0; i < 14; i++) {
    body += ALPHABET[bytes[i]! % ALPHABET.length]!;
  }
  const full = `${body}${computeChecksum(body)}`;
  return `${full.slice(0, 4)}-${full.slice(4, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}`;
}

export function normalizeLicenseKey(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function verifyLicenseKeyChecksum(raw: string): boolean {
  const clean = normalizeLicenseKey(raw);
  if (clean.length !== 16) return false;
  const body = clean.slice(0, 14);
  const checksum = clean.slice(14, 16);
  const expected = computeChecksum(body);
  return timingSafeEqual(Buffer.from(checksum), Buffer.from(expected));
}

export function formatLicenseKey(raw: string): string {
  const clean = normalizeLicenseKey(raw);
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}`;
}

export function maskLicenseKey(raw: string): string {
  const formatted = formatLicenseKey(raw);
  return `${formatted.slice(0, 4)}-****-****-${formatted.slice(-4)}`;
}

export function hashWithPepper(value: string, pepper: string): string {
  return createHmac('sha256', pepper).update(value).digest('hex');
}

export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

export function planDurationMs(plan: 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'LIFETIME'): number | null {
  switch (plan) {
    case 'MONTHLY':
      return 30 * 24 * 60 * 60 * 1000;
    case 'QUARTERLY':
      return 90 * 24 * 60 * 60 * 1000;
    case 'YEARLY':
      return 365 * 24 * 60 * 60 * 1000;
    case 'LIFETIME':
      return null;
  }
}
