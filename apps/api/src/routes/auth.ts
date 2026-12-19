import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type {
  LicenseRecord,
  LicenseRepository,
  SupportTicketRecord,
  SupportTicketReplyRecord,
  UserRecord,
} from '../repository.js';
export type AuthUserRecord = UserRecord;
export type SupportTicketReply = SupportTicketReplyRecord;
export type { SupportTicketRecord };
import type { JwtService } from '../security/jwt.js';
import {
  formatLicenseKey,
  generateRefreshToken,
  hashWithPepper,
  verifyLicenseKeyChecksum,
} from '../security/keys.js';
import {
  generateOpaqueToken,
  generateSixDigitCode,
  hashPassword,
  verifyPassword,
  verifyPkceS256,
} from '../security/password.js';

const RegisterSchema = z.object({
  email: z.string().email().max(160),
  username: z.string().min(2).max(40).regex(/^[a-zA-Z0-9_.-]+$/),
  password: z.string().min(8).max(128),
});

const LoginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(128),
});

const VerifyEmailSchema = z.object({
  email: z.string().email().max(160),
  code: z.string().length(6).regex(/^\d{6}$/),
});

const ResendCodeSchema = z.object({
  email: z.string().email().max(160),
});

const ForgotPasswordSchema = z.object({
  email: z.string().email().max(160),
});

const ResetPasswordSchema = z.object({
  email: z.string().email().max(160),
  code: z.string().length(6).regex(/^\d{6}$/),
  newPassword: z.string().min(8).max(128),
});

const RedeemKeySchema = z.object({
  key: z.string().min(16).max(32),
});

const DesktopLoginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(128),
  hwid: z.string().min(8).max(256),
  appVersion: z.string().min(1).max(32).default('0.2.0'),
  deviceLabel: z.string().min(1).max(64).default('Windows PC'),
});

const DesktopCodeCreateSchema = z.object({
  codeChallenge: z.string().min(32).max(128).optional(),
});

const DesktopExchangeSchema = z.object({
  code: z.string().min(16).max(128),
  codeVerifier: z.string().min(32).max(128).optional(),
  hwid: z.string().min(8).max(256),
  appVersion: z.string().min(1).max(32).default('0.2.0'),
  deviceLabel: z.string().min(1).max(64).default('Windows PC'),
});

const DesktopHeartbeatSchema = z.object({
  refreshToken: z.string().min(16),
  hwid: z.string().min(8).max(256),
});

const SESSION_COOKIE_NAME = 'krovex_session';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ACCESS_TTL_SEC = 15 * 60; // 15 min Always-Online Ed25519 token
const CODE_TTL_MS = 15 * 60 * 1000;
const DESKTOP_CODE_TTL_MS = 5 * 60 * 1000;

function parseCookies(req: FastifyRequest): Record<string, string> {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function setSessionCookie(reply: FastifyReply, token: string): void {
  const isProd = process.env['NODE_ENV'] === 'production';
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isProd) parts.push('Secure');
  reply.header('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(reply: FastifyReply): void {
  const isProd = process.env['NODE_ENV'] === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProd) parts.push('Secure');
  reply.header('Set-Cookie', parts.join('; '));
}

function isLicenseActive(lic: LicenseRecord): boolean {
  if (lic.status !== 'ACTIVE') return false;
  if (lic.expiresAt && lic.expiresAt.getTime() < Date.now()) return false;
  return true;
}

const CreateTicketSchema = z.object({
  category: z.enum(['fivem', 'install', 'license', 'performance', 'billing']).default('performance'),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(2000),
});

const TicketReplySchema = z.object({
  message: z.string().trim().min(1).max(2000),
  status: z.enum(['OPEN', 'ANSWERED', 'CLOSED']).optional(),
});

export function registerAuthRoutes(
  app: FastifyInstance,
  repo: LicenseRepository,
  jwt: JwtService,
  options: {
    pepper: string;
    hashIp: (req: FastifyRequest) => string;
    isHwidBlacklisted: (hwidHash: string) => Promise<boolean> | boolean;
    requireAdmin?: (req: FastifyRequest) => boolean;
  }
): { resolveSessionUser: (req: FastifyRequest) => Promise<AuthUserRecord | null> } {
  const failedLogins = new Map<string, { count: number; lockedUntil: number }>();
  const downloadTickets = new Map<string, { userId: string; email: string; expiresAt: number; used: boolean }>();

  const MAX_FAILED_LOGINS = 5;
  const LOCKOUT_MS = 15 * 60 * 1000;

  const checkLockout = (key: string): number => {
    const rec = failedLogins.get(key);
    if (!rec) return 0;
    if (rec.lockedUntil > Date.now()) return Math.ceil((rec.lockedUntil - Date.now()) / 1000);
    if (rec.lockedUntil > 0 && rec.lockedUntil <= Date.now()) {
      failedLogins.delete(key);
    }
    return 0;
  };

  const recordFailedLogin = (key: string): boolean => {
    const cur = failedLogins.get(key) ?? { count: 0, lockedUntil: 0 };
    cur.count += 1;
    if (cur.count >= MAX_FAILED_LOGINS) {
      cur.lockedUntil = Date.now() + LOCKOUT_MS;
      failedLogins.set(key, cur);
      return true;
    }
    failedLogins.set(key, cur);
    return false;
  };

  const clearFailedLogin = (key: string): void => {
    failedLogins.delete(key);
  };

  const isDev = process.env['NODE_ENV'] !== 'production';
  const webUrl = process.env['WEB_URL'] ?? 'http://localhost:3000';

  const createSession = async (userId: string, req: FastifyRequest): Promise<string> => {
    const raw = generateOpaqueToken(32);
    const tokenHash = hashWithPepper(raw, options.pepper);
    await repo.createUserSession({
      userId,
      tokenHash,
      ipHash: options.hashIp(req),
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 200) : null,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });
    return raw;
  };

  const resolveSessionUser = async (req: FastifyRequest): Promise<AuthUserRecord | null> => {
    const authHeader = req.headers.authorization;
    let rawToken: string | null = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      rawToken = authHeader.slice(7).trim();
    } else {
      const cookies = parseCookies(req);
      rawToken = cookies[SESSION_COOKIE_NAME] ?? null;
    }
    if (!rawToken) return null;
    const tokenHash = hashWithPepper(rawToken, options.pepper);
    const sess = await repo.findUserSessionByTokenHash(tokenHash);
    if (!sess || sess.revokedAt || sess.expiresAt.getTime() < Date.now()) return null;
    return repo.findUserById(sess.userId);
  };

  const issueVerificationCode = async (userId: string, type: 'EMAIL_VERIFY' | 'PASSWORD_RESET'): Promise<string> => {
    const code = generateSixDigitCode();
    const codeHash = hashWithPepper(`${type}:${userId}:${code}`, options.pepper);
    await repo.createVerificationToken({
      userId,
      type,
      codeHash,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    });
    return code;
  };

  const serializeUser = (u: AuthUserRecord) => ({
    id: u.id,
    email: u.email,
    username: u.username,
    discordConnected: Boolean(u.discordId),
    emailVerified: Boolean(u.emailVerifiedAt),
    createdAt: u.createdAt,
  });

  const issueDesktopSessionForUser = async (
    user: AuthUserRecord,
    input: { hwid: string; appVersion: string; deviceLabel: string },
    req: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!user.emailVerifiedAt) {
      return reply.code(403).send({
        error: 'EMAIL_NOT_VERIFIED',
        message: 'Verify your email address before using Krovex Desktop.',
      });
    }

    const hwidHash = hashWithPepper(input.hwid, options.pepper);
    if (await options.isHwidBlacklisted(hwidHash)) {
      await repo.addAudit({
        actor: user.email,
        action: 'auth.desktop.blocked_hwid',
        target: hwidHash.slice(0, 12),
        metaJson: JSON.stringify({ userId: user.id }),
        ipHash: options.hashIp(req),
      });
      return reply.code(403).send({
        error: 'HWID_BLACKLISTED',
        message: 'This device has been blacklisted by Krovex Security.',
      });
    }

    const userLicenses = await repo.listLicensesByUserId(user.id);
    const activeLicense = userLicenses.find((l) => isLicenseActive(l));

    if (!activeLicense) {
      const revoked = userLicenses.find((l) => l.status === 'REVOKED');
      const suspended = userLicenses.find((l) => l.status === 'SUSPENDED');
      const expired = userLicenses.find(
        (l) => l.status === 'EXPIRED' || (l.expiresAt && l.expiresAt.getTime() < Date.now())
      );
      return reply.code(403).send({
        error: revoked
          ? 'LICENSE_REVOKED'
          : suspended
            ? 'LICENSE_SUSPENDED'
            : expired
              ? 'LICENSE_EXPIRED'
              : 'NO_ACTIVE_LICENSE',
        message: revoked
          ? 'Your Krovex license has been revoked.'
          : suspended
            ? 'Your Krovex license is currently suspended.'
            : expired
              ? 'Your Krovex license has expired. Renew your plan to continue.'
              : 'No active Krovex license found on this account. Redeem a key or choose a plan first.',
      });
    }

    const devices = await repo.listDevicesForLicense(activeLicense.id);
    const alreadyBound = devices.find((d) => d.hwidHash === hwidHash);
    if (!alreadyBound && devices.length >= activeLicense.maxDevices) {
      return reply.code(403).send({
        error: 'DEVICE_LIMIT_REACHED',
        message: `This license is already bound to another PC (max ${activeLicense.maxDevices}). Reset your HWID from krovex.gg/account.`,
      });
    }

    const device = await repo.upsertDevice({
      licenseId: activeLicense.id,
      hwidHash,
      label: input.deviceLabel,
      ipHash: options.hashIp(req),
    });

    const refreshRaw = generateRefreshToken();
    const refreshHash = hashWithPepper(refreshRaw, options.pepper);
    await repo.createRefreshToken({
      tokenHash: refreshHash,
      licenseId: activeLicense.id,
      deviceId: device.id,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    const accessToken = await jwt.signAccessToken(
      {
        sub: activeLicense.id,
        plan: activeLicense.plan,
        hwidHash,
        deviceId: device.id,
        expiresAt: activeLicense.expiresAt ? activeLicense.expiresAt.toISOString() : null,
      },
      ACCESS_TTL_SEC
    );

    await repo.updateUser(user.id, { lastLoginAt: new Date() });
    user.lastLoginAt = new Date().toISOString();
    await repo.addAudit({
      actor: user.email,
      action: 'auth.desktop.login',
      target: activeLicense.id,
      metaJson: JSON.stringify({ deviceLabel: input.deviceLabel, appVersion: input.appVersion }),
      ipHash: options.hashIp(req),
    });

    return reply.send({
      ok: true,
      accessToken,
      refreshToken: refreshRaw,
      publicKeyPem: jwt.publicKeyPem,
      user: serializeUser(user),
      license: {
        id: activeLicense.id,
        keyMasked: activeLicense.keyMasked,
        plan: activeLicense.plan,
        status: activeLicense.status,
        expiresAt: activeLicense.expiresAt ? activeLicense.expiresAt.toISOString() : null,
      },
      device: {
        id: device.id,
        label: device.label,
      },
    });
  };

  // 1. Register (Email + Username + Password)
  app.post(
    '/v1/auth/register',
    { config: { rateLimit: { max: 8, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = RegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_INPUT', details: parsed.error.flatten() });
      }
      const email = parsed.data.email.trim().toLowerCase();
      if (await repo.findUserByEmail(email)) {
        return reply.code(409).send({ error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' });
      }

      const autoVerify = process.env['AUTO_VERIFY_EMAIL'] === 'true' || !process.env['RESEND_API_KEY'];
      const passwordHash = await hashPassword(parsed.data.password);
      const user = await repo.createUser({
        email,
        username: parsed.data.username.trim(),
        passwordHash,
        discordId: null,
        emailVerifiedAt: autoVerify ? new Date() : null,
        lastLoginAt: null,
      });

      const verifyCode = autoVerify ? null : await issueVerificationCode(user.id, 'EMAIL_VERIFY');
      const sessionToken = await createSession(user.id, req);
      setSessionCookie(reply, sessionToken);

      await repo.addAudit({
        actor: email,
        action: 'auth.register',
        target: user.id,
        metaJson: JSON.stringify({ username: user.username, autoVerified: autoVerify }),
        ipHash: options.hashIp(req),
      });

      return reply.code(201).send({
        ok: true,
        sessionToken,
        user: serializeUser(user),
        verificationRequired: !autoVerify,
        ...(isDev && verifyCode ? { devVerificationCode: verifyCode } : {}),
      });
    }
  );

  // 2. Verify Email (6-digit code)
  app.post(
    '/v1/auth/verify-email',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = VerifyEmailSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_INPUT' });
      }
      const email = parsed.data.email.trim().toLowerCase();
      const user = await repo.findUserByEmail(email);
      if (!user) return reply.code(404).send({ error: 'USER_NOT_FOUND' });

      const expectedHash = hashWithPepper(`EMAIL_VERIFY:${user.id}:${parsed.data.code}`, options.pepper);
      const match = await repo.findValidVerificationToken({
        userId: user.id,
        type: 'EMAIL_VERIFY',
        codeHash: expectedHash,
      });
      if (!match) {
        return reply.code(400).send({ error: 'INVALID_OR_EXPIRED_CODE', message: 'Invalid or expired 6-digit code.' });
      }

      await repo.markVerificationTokenUsed(match.id);
      const updatedUser = (await repo.updateUser(user.id, { emailVerifiedAt: new Date() })) ?? {
        ...user,
        emailVerifiedAt: new Date().toISOString(),
      };
      const sessionToken = await createSession(updatedUser.id, req);
      setSessionCookie(reply, sessionToken);

      await repo.addAudit({
        actor: email,
        action: 'auth.verify_email',
        target: updatedUser.id,
        metaJson: '{}',
        ipHash: options.hashIp(req),
      });

      return reply.send({ ok: true, sessionToken, user: serializeUser(updatedUser) });
    }
  );

  // 3. Resend Verification Code
  app.post(
    '/v1/auth/resend-code',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = ResendCodeSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_INPUT' });
      const email = parsed.data.email.trim().toLowerCase();
      const user = await repo.findUserByEmail(email);
      if (!user) return reply.send({ ok: true });
      const verifyCode = await issueVerificationCode(user.id, 'EMAIL_VERIFY');
      return reply.send({ ok: true, ...(isDev ? { devVerificationCode: verifyCode } : {}) });
    }
  );

  // 4. Login (Web / Account Portal)
  app.post(
    '/v1/auth/login',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = LoginSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_INPUT' });

      const email = parsed.data.email.trim().toLowerCase();
      const lockKey = `${email}:${options.hashIp(req)}`;
      const lockedSec = checkLockout(lockKey);
      if (lockedSec > 0) {
        return reply.code(429).send({
          error: 'ACCOUNT_TEMPORARILY_LOCKED',
          message: `Troppi tentativi falliti. Riprova tra ${Math.ceil(lockedSec / 60)} minuti.`,
        });
      }

      const user = await repo.findUserByEmail(email);
      if (!user || !user.passwordHash) {
        const locked = recordFailedLogin(lockKey);
        if (locked) {
          await repo.addAudit({
            actor: email,
            action: 'auth.lockout',
            target: 'web_login',
            metaJson: '{}',
            ipHash: options.hashIp(req),
          });
        }
        return reply.code(401).send({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      }

      const valid = await verifyPassword(parsed.data.password, user.passwordHash);
      if (!valid) {
        const locked = recordFailedLogin(lockKey);
        if (locked) {
          await repo.addAudit({
            actor: email,
            action: 'auth.lockout',
            target: 'web_login',
            metaJson: '{}',
            ipHash: options.hashIp(req),
          });
        }
        return reply.code(401).send({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      }
      clearFailedLogin(lockKey);

      await repo.updateUser(user.id, { lastLoginAt: new Date() });
    user.lastLoginAt = new Date().toISOString();
      const sessionToken = await createSession(user.id, req);
      setSessionCookie(reply, sessionToken);

      const licenses = await repo.listLicensesByUserId(user.id);
      await repo.addAudit({
        actor: email,
        action: 'auth.login',
        target: user.id,
        metaJson: '{}',
        ipHash: options.hashIp(req),
      });

      return reply.send({
        ok: true,
        sessionToken,
        user: serializeUser(user),
        licenses: licenses.map((l) => ({
          id: l.id,
          keyMasked: l.keyMasked,
          plan: l.plan,
          status: l.status,
          expiresAt: l.expiresAt ? l.expiresAt.toISOString() : null,
          maxDevices: l.maxDevices,
        })),
      });
    }
  );

  // 5. Logout
  app.post('/v1/auth/logout', async (req, reply) => {
    const authHeader = req.headers.authorization;
    const rawToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : parseCookies(req)[SESSION_COOKIE_NAME] ?? null;
    if (rawToken) {
      const tokenHash = hashWithPepper(rawToken, options.pepper);
      await repo.revokeUserSessionByTokenHash(tokenHash);
    }
    clearSessionCookie(reply);
    return reply.send({ ok: true });
  });

  // 6. Current User + Licenses + Devices
  app.get('/v1/auth/me', async (req, reply) => {
    const user = await resolveSessionUser(req);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const licenses = await repo.listLicensesByUserId(user.id);
    const enriched = await Promise.all(
      licenses.map(async (l) => {
        const devices = await repo.listDevicesForLicense(l.id);
        return {
          id: l.id,
          keyMasked: l.keyMasked,
          plan: l.plan,
          status: l.status,
          expiresAt: l.expiresAt ? l.expiresAt.toISOString() : null,
          maxDevices: l.maxDevices,
          lastHwidResetAt: l.lastHwidResetAt ? l.lastHwidResetAt.toISOString() : null,
          devices: devices.map((d) => ({
            id: d.id,
            label: d.label,
            firstSeen: d.firstSeen.toISOString(),
            lastSeen: d.lastSeen.toISOString(),
          })),
        };
      })
    );

    return reply.send({
      ok: true,
      user: serializeUser(user),
      licenses: enriched,
      hasActiveLicense: licenses.some((l) => isLicenseActive(l)),
    });
  });

  // 7. Forgot / Reset Password
  app.post(
    '/v1/auth/forgot-password',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = ForgotPasswordSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_INPUT' });
      const user = await repo.findUserByEmail(parsed.data.email.trim().toLowerCase());
      if (!user) return reply.send({ ok: true });
      const code = await issueVerificationCode(user.id, 'PASSWORD_RESET');
      return reply.send({ ok: true, ...(isDev ? { devResetCode: code } : {}) });
    }
  );

  app.post(
    '/v1/auth/reset-password',
    { config: { rateLimit: { max: 8, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = ResetPasswordSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_INPUT' });
      const user = await repo.findUserByEmail(parsed.data.email.trim().toLowerCase());
      if (!user) return reply.code(400).send({ error: 'INVALID_OR_EXPIRED_CODE' });

      const expectedHash = hashWithPepper(`PASSWORD_RESET:${user.id}:${parsed.data.code}`, options.pepper);
      const match = await repo.findValidVerificationToken({
        userId: user.id,
        type: 'PASSWORD_RESET',
        codeHash: expectedHash,
      });
      if (!match) return reply.code(400).send({ error: 'INVALID_OR_EXPIRED_CODE' });

      await repo.markVerificationTokenUsed(match.id);
      const newHash = await hashPassword(parsed.data.newPassword);
      await repo.updateUser(user.id, { passwordHash: newHash });
      await repo.revokeAllUserSessions(user.id);
      return reply.send({ ok: true });
    }
  );

  // 8. Discord OAuth2 (optional, ready when env vars are set)
  app.get('/v1/auth/discord', async (_req, reply) => {
    const clientId = process.env['DISCORD_CLIENT_ID'];
    const redirectUri = process.env['DISCORD_REDIRECT_URI'] ?? 'http://localhost:4000/v1/auth/discord/callback';
    if (!clientId) {
      return reply.code(503).send({
        error: 'DISCORD_OAUTH_NOT_CONFIGURED',
        message: 'Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in apps/api/.env to enable Discord Login.',
      });
    }
    const state = generateOpaqueToken(16);
    const isProd = process.env['NODE_ENV'] === 'production';
    const stateCookie = [
      `krovex_oauth_state=${encodeURIComponent(state)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      'Max-Age=600',
      ...(isProd ? ['Secure'] : []),
    ].join('; ');
    reply.header('Set-Cookie', stateCookie);
    const url =
      `https://discord.com/api/oauth2/authorize?client_id=${encodeURIComponent(clientId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=identify%20email&state=${encodeURIComponent(state)}`;
    return reply.redirect(url);
  });

  app.get('/v1/auth/discord/callback', async (req, reply) => {
    const query = req.query as { code?: string; state?: string };
    const cookies = parseCookies(req);
    const expectedState = cookies['krovex_oauth_state'];
    const clientId = process.env['DISCORD_CLIENT_ID'];
    const clientSecret = process.env['DISCORD_CLIENT_SECRET'];
    const redirectUri = process.env['DISCORD_REDIRECT_URI'] ?? 'http://localhost:4000/v1/auth/discord/callback';
    if (!query.code || !query.state || !expectedState || query.state !== expectedState || !clientId || !clientSecret) {
      return reply.redirect(`${webUrl}/account?error=discord_oauth`);
    }

    try {
      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          code: query.code,
          redirect_uri: redirectUri,
        }),
      });
      if (!tokenRes.ok) return reply.redirect(`${webUrl}/account?error=discord_token`);
      const tokenData = (await tokenRes.json()) as { access_token?: string };
      if (!tokenData.access_token) return reply.redirect(`${webUrl}/account?error=discord_token`);

      const userRes = await fetch('https://discord.com/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (!userRes.ok) return reply.redirect(`${webUrl}/account?error=discord_profile`);
      const dUser = (await userRes.json()) as { id: string; username: string; email?: string; verified?: boolean };

      let user = await repo.findUserByDiscordId(dUser.id);
      if (!user && dUser.email && dUser.verified === true) {
        user = await repo.findUserByEmail(dUser.email.toLowerCase());
      }
      if (!user) {
        const email =
          dUser.email && dUser.verified === true
            ? dUser.email.toLowerCase()
            : `${dUser.id}@discord.krovex.local`;
        user = await repo.createUser({
          email,
          username: dUser.username,
          passwordHash: null,
          discordId: dUser.id,
          emailVerifiedAt: dUser.verified === true ? new Date() : null,
          lastLoginAt: new Date(),
        });
      } else {
        user =
          (await repo.updateUser(user.id, {
            discordId: dUser.id,
            ...(dUser.verified === true && !user.emailVerifiedAt ? { emailVerifiedAt: new Date() } : {}),
            lastLoginAt: new Date(),
          })) ?? user;
      }

      const sessionToken = await createSession(user.id, req);
      setSessionCookie(reply, sessionToken);
      return reply.redirect(`${webUrl}/account`);
    } catch {
      return reply.redirect(`${webUrl}/account?error=discord_failed`);
    }
  });

  // 9. Redeem One-Time Non-Decryptable License Key (Account-Bound)
  app.post(
    '/v1/licenses/redeem',
    { config: { rateLimit: { max: 8, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const user = await resolveSessionUser(req);
      if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });
      if (!user.emailVerifiedAt) {
        return reply.code(403).send({
          error: 'EMAIL_NOT_VERIFIED',
          message: 'Verify your email before redeeming a license key.',
        });
      }

      const parsed = RedeemKeySchema.safeParse(req.body);
      if (!parsed.success || !verifyLicenseKeyChecksum(parsed.data.key)) {
        return reply.code(400).send({ error: 'INVALID_KEY_FORMAT', message: 'Invalid license key format.' });
      }

      const formatted = formatLicenseKey(parsed.data.key);
      const keyHash = hashWithPepper(formatted, options.pepper);
      const license = await repo.findLicenseByKeyHash(keyHash);
      if (!license) {
        return reply.code(404).send({ error: 'LICENSE_NOT_FOUND', message: 'License key not found.' });
      }
      if (license.status !== 'ACTIVE') {
        return reply.code(403).send({ error: `LICENSE_${license.status}`, message: `License is ${license.status.toLowerCase()}.` });
      }
      if (license.userId || license.redeemedAt) {
        return reply.code(409).send({
          error: 'KEY_ALREADY_REDEEMED',
          message: 'This license key has already been redeemed on an account.',
        });
      }

      const updated = await repo.updateLicense(license.id, { userId: user.id, redeemedAt: new Date() });
      if (!updated) {
        return reply.code(500).send({
          error: 'LICENSE_REDEEM_FAILED',
          message: 'Failed to bind license to account. Please try again.',
        });
      }

      await repo.addAudit({
        actor: user.email,
        action: 'license.redeem',
        target: license.id,
        metaJson: JSON.stringify({ plan: license.plan, keyMasked: license.keyMasked }),
        ipHash: options.hashIp(req),
      });

      return reply.send({
        ok: true,
        license: {
          id: updated?.id ?? license.id,
          keyMasked: license.keyMasked,
          plan: license.plan,
          status: license.status,
          expiresAt: license.expiresAt ? license.expiresAt.toISOString() : null,
        },
      });
    }
  );

  // 10. Desktop Hard-Gate Login (Email + Password + HWID -> Always-Online Ed25519 Token)
  app.post(
    '/v1/auth/desktop-login',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = DesktopLoginSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_INPUT' });

      const email = parsed.data.email.trim().toLowerCase();
      const lockoutSec = checkLockout(`desktop:${email}`);
      if (lockoutSec > 0) {
        return reply.code(429).send({
          error: 'ACCOUNT_LOCKED',
          message: `Too many failed attempts. Try again in ${Math.ceil(lockoutSec / 60)} minutes.`,
        });
      }
      const user = await repo.findUserByEmail(email);
      if (!user || !user.passwordHash) {
        recordFailedLogin(`desktop:${email}`);
        return reply.code(401).send({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      }
      const valid = await verifyPassword(parsed.data.password, user.passwordHash);
      if (!valid) {
        recordFailedLogin(`desktop:${email}`);
        return reply.code(401).send({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      }
      failedLogins.delete(`desktop:${email}`);

      return issueDesktopSessionForUser(user, parsed.data, req, reply);
    }
  );

  // 11. Desktop Deep-Link Code Generation (from Web /account -> krovex://auth?code=...)
  app.post('/v1/auth/desktop-code', async (req, reply) => {
    const user = await resolveSessionUser(req);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const parsed = DesktopCodeCreateSchema.safeParse(req.body ?? {});
    const rawCode = generateOpaqueToken(24);
    const codeHash = hashWithPepper(rawCode, options.pepper);
    await repo.createDesktopAuthCode({
      userId: user.id,
      codeHash,
      codeChallenge: parsed.success ? parsed.data.codeChallenge ?? null : null,
      expiresAt: new Date(Date.now() + DESKTOP_CODE_TTL_MS),
    });

    return reply.send({
      ok: true,
      code: rawCode,
      deepLink: `krovex://auth?code=${encodeURIComponent(rawCode)}`,
      expiresInSeconds: Math.floor(DESKTOP_CODE_TTL_MS / 1000),
    });
  });

  // 12. Desktop Deep-Link Code Exchange (PKCE verified)
  app.post(
    '/v1/auth/desktop-exchange',
    { config: { rateLimit: { max: 15, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const parsed = DesktopExchangeSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_INPUT' });

      const codeHash = hashWithPepper(parsed.data.code, options.pepper);
      const record = await repo.findDesktopAuthCodeByHash(codeHash);
      if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
        return reply.code(401).send({ error: 'INVALID_OR_EXPIRED_CODE' });
      }
      if (record.codeChallenge) {
        if (!parsed.data.codeVerifier || !verifyPkceS256(parsed.data.codeVerifier, record.codeChallenge)) {
          return reply.code(401).send({ error: 'PKCE_VERIFICATION_FAILED' });
        }
      }

      await repo.markDesktopAuthCodeUsed(record.id);
      const user = await repo.findUserById(record.userId);
      if (!user) return reply.code(404).send({ error: 'USER_NOT_FOUND' });

      return issueDesktopSessionForUser(user, parsed.data, req, reply);
    }
  );

  // 13. Always-Online Desktop Heartbeat (rotates short-lived Ed25519 token, enforces revocation)
  app.post('/v1/auth/desktop-heartbeat', async (req, reply) => {
    const parsed = DesktopHeartbeatSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_INPUT' });

    const hwidHash = hashWithPepper(parsed.data.hwid, options.pepper);
    if (await options.isHwidBlacklisted(hwidHash)) {
      return reply.code(403).send({ error: 'HWID_BLACKLISTED' });
    }

    const tokenHash = hashWithPepper(parsed.data.refreshToken, options.pepper);
    const stored = await repo.findRefreshTokenByHash(tokenHash);
    if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
      return reply.code(401).send({ error: 'SESSION_EXPIRED' });
    }

    const license = await repo.findLicenseById(stored.licenseId);
    if (!license) {
      return reply.code(403).send({ error: 'LICENSE_NOT_FOUND' });
    }
    if (license.expiresAt && license.expiresAt.getTime() < Date.now()) {
      if (license.status === 'ACTIVE') {
        await repo.updateLicense(license.id, { status: 'EXPIRED' });
      }
      return reply.code(403).send({ error: 'LICENSE_EXPIRED' });
    }
    if (license.status !== 'ACTIVE') {
      return reply.code(403).send({ error: `LICENSE_${license.status}` });
    }

    const devices = await repo.listDevicesForLicense(license.id);
    const bound = devices.find((d) => d.id === stored.deviceId && d.hwidHash === hwidHash);
    if (!bound) {
      return reply.code(403).send({ error: 'DEVICE_UNBOUND' });
    }

    await repo.upsertDevice({
      licenseId: license.id,
      hwidHash,
      label: bound.label,
      ipHash: options.hashIp(req),
    });

    const accessToken = await jwt.signAccessToken(
      {
        sub: license.id,
        plan: license.plan,
        hwidHash,
        deviceId: bound.id,
        expiresAt: license.expiresAt ? license.expiresAt.toISOString() : null,
      },
      ACCESS_TTL_SEC
    );

    return reply.send({
      ok: true,
      accessToken,
      status: license.status,
      plan: license.plan,
      expiresAt: license.expiresAt ? license.expiresAt.toISOString() : null,
      serverTime: new Date().toISOString(),
    });
  });

  // 14. Customer Support Tickets (Create, List Mine, Reply)
  app.get('/v1/tickets/mine', async (req, reply) => {
    const user = await resolveSessionUser(req);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    return reply.send({
      ok: true,
      tickets: await repo.listSupportTicketsByUser(user.id),
    });
  });

  app.post('/v1/tickets', async (req, reply) => {
    const user = await resolveSessionUser(req);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const parsed = CreateTicketSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_TICKET' });

    const ticket = await repo.createSupportTicket({
      id: `TKT-${randomBytes(3).toString('hex').toUpperCase()}`,
      userId: user.id,
      userEmail: user.email,
      username: user.username,
      category: parsed.data.category,
      subject: parsed.data.subject,
      initialMessage: parsed.data.message,
    });
    await repo.addAudit({
      actor: user.email,
      action: 'ticket.create',
      target: ticket.id,
      metaJson: JSON.stringify({ category: ticket.category, subject: ticket.subject }),
      ipHash: options.hashIp(req),
    });
    return reply.code(201).send({ ok: true, ticket });
  });

  app.post('/v1/tickets/:id/reply', async (req, reply) => {
    const user = await resolveSessionUser(req);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const { id } = req.params as { id: string };
    const existing = await repo.findSupportTicketById(id);
    if (!existing || existing.userId !== user.id) return reply.code(404).send({ error: 'TICKET_NOT_FOUND' });

    const parsed = TicketReplySchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_REPLY' });

    const ticket = await repo.addSupportTicketReply({
      ticketId: id,
      sender: 'customer',
      author: user.username,
      message: parsed.data.message,
      status: 'OPEN',
    });
    if (!ticket) return reply.code(404).send({ error: 'TICKET_NOT_FOUND' });
    return reply.send({ ok: true, ticket });
  });

  // 15. Admin Ticket Management (List All & Reply / Close)
  app.get('/v1/admin/tickets', async (req, reply) => {
    if (!options.requireAdmin?.(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    return reply.send({ ok: true, tickets: await repo.listSupportTickets() });
  });

  app.post('/v1/admin/tickets/:id/reply', async (req, reply) => {
    if (!options.requireAdmin?.(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { id } = req.params as { id: string };
    const parsed = TicketReplySchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_REPLY' });

    const ticket = await repo.addSupportTicketReply({
      ticketId: id,
      sender: 'staff',
      author: 'Staff Krovex',
      message: parsed.data.message,
      status: parsed.data.status ?? 'ANSWERED',
    });
    if (!ticket) return reply.code(404).send({ error: 'TICKET_NOT_FOUND' });
    await repo.addAudit({
      actor: 'admin',
      action: 'ticket.staff_reply',
      target: ticket.id,
      metaJson: JSON.stringify({ status: ticket.status }),
      ipHash: options.hashIp(req),
    });
    return reply.send({ ok: true, ticket });
  });

  // 16. Server-Gated Customer Installer Download (60s single-use ticket, active license required)
  app.post('/v1/downloads/ticket', async (req, reply) => {
    const user = await resolveSessionUser(req);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    if (!user.emailVerifiedAt) return reply.code(403).send({ error: 'EMAIL_NOT_VERIFIED' });

    const userLicenses = await repo.listLicensesByUserId(user.id);
    if (!userLicenses.some((l) => isLicenseActive(l))) {
      return reply.code(403).send({
        error: 'ACTIVE_LICENSE_REQUIRED',
        message: 'An active Krovex license is required to download the installer.',
      });
    }

    const rawTicket = generateOpaqueToken(24);
    const ticketHash = hashWithPepper(rawTicket, options.pepper);
    downloadTickets.set(ticketHash, {
      userId: user.id,
      email: user.email,
      expiresAt: Date.now() + 60_000,
      used: false,
    });

    await repo.addAudit({
      actor: user.email,
      action: 'download.ticket_issued',
      target: 'Krovex-Setup-0.1.0.exe',
      metaJson: '{}',
      ipHash: options.hashIp(req),
    });

    return reply.send({
      ok: true,
      downloadUrl: `/v1/downloads/file?ticket=${encodeURIComponent(rawTicket)}`,
      expiresInSeconds: 60,
    });
  });

  app.get('/v1/downloads/file', async (req, reply) => {
    const query = req.query as { ticket?: string };
    if (!query.ticket) return reply.code(401).send({ error: 'DOWNLOAD_TICKET_REQUIRED' });

    const ticketHash = hashWithPepper(query.ticket, options.pepper);
    const entry = downloadTickets.get(ticketHash);
    if (!entry || entry.used || entry.expiresAt < Date.now()) {
      return reply.code(403).send({ error: 'INVALID_OR_EXPIRED_TICKET' });
    }

    const candidates = [
      process.env['KROVEX_INSTALLER_PATH'] ?? '',
      resolve(process.cwd(), '../desktop/dist-installer/Krovex-Setup-0.1.0.exe'),
      resolve(process.cwd(), 'apps/desktop/dist-installer/Krovex-Setup-0.1.0.exe'),
    ].filter(Boolean);
    const installerPath = candidates.find((p) => existsSync(p));
    if (!installerPath) {
      return reply.code(404).send({ error: 'INSTALLER_NOT_FOUND' });
    }
    entry.used = true;

    const stat = statSync(installerPath);
    await repo.addAudit({
      actor: entry.email,
      action: 'download.installer',
      target: 'Krovex-Setup-0.1.0.exe',
      metaJson: JSON.stringify({ bytes: stat.size }),
      ipHash: options.hashIp(req),
    });

    reply.header('Content-Type', 'application/octet-stream');
    reply.header('Content-Disposition', 'attachment; filename="Krovex-Setup-0.1.0.exe"');
    reply.header('Content-Length', String(stat.size));
    reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');
    return reply.send(createReadStream(installerPath));
  });

  return { resolveSessionUser };
}
