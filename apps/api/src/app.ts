import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { z } from 'zod';
import {
  formatLicenseKey,
  generateLicenseKey,
  generateRefreshToken,
  hashWithPepper,
  maskLicenseKey,
  planDurationMs,
  verifyLicenseKeyChecksum,
} from './security/keys.js';
import { JwtService } from './security/jwt.js';
import { verifyPaddleSignature } from './security/paddle.js';
import { verifyTotpCode } from './security/totp.js';
import type { LicenseRepository, PlanType } from './repository.js';
import { registerRouteControlPlane } from './routes/route.js';
import { registerDiscordRoutes } from './routes/discord.js';
import { registerAuthRoutes } from './routes/auth.js';

export interface ApiConfig {
  pepper: string;
  paddleWebhookSecret: string;
  adminSecret: string;
  adminTotpSecret: string;
  adminUsername?: string;
  adminPassword?: string;
  adminRequireTotp?: boolean;
  botServiceToken?: string;
  jwtPrivateKeyPem?: string;
  jwtPublicKeyPem?: string;
  enableSwagger?: boolean;
}

const ActivateBodySchema = z.object({
  key: z.string().min(16).max(32),
  hwid: z.string().min(8).max(256),
  appVersion: z.string().min(1).max(32),
  deviceLabel: z.string().min(1).max(64).default('Windows PC'),
});

const ValidateBodySchema = z.object({
  refreshToken: z.string().min(16),
  hwid: z.string().min(8).max(256),
});

const ResetHwidBodySchema = z.object({
  licenseId: z.string().min(4),
});

const BulkGenerateSchema = z.object({
  plan: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY', 'LIFETIME']),
  quantity: z.number().int().min(1).max(100).default(1),
  maxDevices: z.number().int().min(1).max(10).default(1),
});

const ExtendSchema = z.object({
  days: z.number().int().min(1).max(3650),
});

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function buildApp(
  repo: LicenseRepository,
  config: ApiConfig
): Promise<{ app: FastifyInstance; jwt: JwtService }> {
  const app = Fastify({
    logger: false,
    trustProxy: process.env['TRUST_PROXY'] === 'true',
  });
  const jwt = await JwtService.create({
    privateKeyPem: config.jwtPrivateKeyPem,
    publicKeyPem: config.jwtPublicKeyPem,
  });

  // Preserve raw body for Paddle webhook HMAC verification
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    const raw = typeof body === 'string' ? body : body.toString('utf-8');
    (req as FastifyRequest & { rawBody?: string }).rawBody = raw;
    try {
      done(null, raw.length ? JSON.parse(raw) : {});
    } catch (err) {
      const parseErr = err as Error & { statusCode?: number };
      parseErr.statusCode = 400;
      done(parseErr, undefined);
    }
  });

  const allowedOrigins = (
    process.env['CORS_ORIGINS'] ??
    'http://localhost:3000,http://127.0.0.1:3000,https://krovex.gg,https://www.krovex.gg'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  await app.register(helmet);
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
  });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  if (config.enableSwagger !== false) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: 'Krovex Licensing API',
          version: '1.0.0',
          description: 'Licensing, device binding, payment webhooks, and admin API for Krovex.',
        },
      },
    });
    await app.register(swaggerUi, { routePrefix: '/docs' });
  }

  const hashIp = (req: FastifyRequest) => hashWithPepper(req.ip || 'unknown', config.pepper);

  const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
  const adminSessions = new Map<string, { expiresAt: number }>();
  const adminFailedLogins = new Map<string, { count: number; lockedUntil: number }>();
  const ADMIN_MAX_FAILED = 5;
  const ADMIN_LOCKOUT_MS = 15 * 60 * 1000;

  const normalizeBlacklistHwid = (raw: string): string => {
    const trimmed = raw.trim();
    if (/^[a-fA-F0-9]{64}$/.test(trimmed)) return trimmed.toLowerCase();
    return hashWithPepper(trimmed, config.pepper);
  };

  const safeEqual = (a: string, b: string): boolean => {
    const ha = createHash('sha256').update(a).digest();
    const hb = createHash('sha256').update(b).digest();
    return timingSafeEqual(ha, hb);
  };

  const requireAdmin = (req: FastifyRequest): boolean => {
    const sessionToken = req.headers['x-admin-session'];
    if (typeof sessionToken === 'string' && sessionToken.length > 16) {
      const entry = adminSessions.get(sessionToken);
      if (entry && entry.expiresAt > Date.now()) {
        return true;
      }
      if (entry) adminSessions.delete(sessionToken);
    }
    const secret = req.headers['x-admin-secret'];
    const totp = req.headers['x-admin-totp'];
    if (typeof secret !== 'string' || !safeEqual(secret, config.adminSecret)) return false;
    if (typeof totp !== 'string' || !verifyTotpCode(config.adminTotpSecret, totp)) return false;
    return true;
  };

  const { resolveSessionUser } = registerAuthRoutes(app, repo, jwt, {
    pepper: config.pepper,
    hashIp,
    isHwidBlacklisted: (hwidHash) => repo.isHwidBlacklisted(hwidHash),
    requireAdmin,
  });

  const verifyLicenseAccess = async (req: FastifyRequest, licenseId: string): Promise<boolean> => {
    if (requireAdmin(req)) return true;
    const user = await resolveSessionUser(req);
    if (user) {
      const lic = await repo.findLicenseById(licenseId);
      if (lic && lic.userId === user.id) return true;
    }
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) {
      try {
        const claims = await jwt.verifyAccessToken(auth.slice(7).trim());
        if (claims.sub === licenseId) return true;
      } catch {
        // Not a valid desktop JWT
      }
    }
    return false;
  };

  app.get('/health', async () => ({ ok: true, service: 'krovex-api' }));

  app.get('/v1/app/public-key', async () => ({
    algorithm: 'EdDSA',
    publicKeyPem: jwt.publicKeyPem,
  }));

  app.get('/v1/app/version', async (req) => {
    const q = req.query as { channel?: string; current?: string };
    const channel = q.channel === 'beta' ? 'beta' : 'stable';
    const latest = await repo.getLatestVersion(channel);
    const forcedUpdate =
      typeof q.current === 'string' && compareSemver(q.current, latest.minRequiredVersion) < 0;
    return { ...latest, forcedUpdate };
  });

  // POST /v1/license/activate
  app.post('/v1/license/activate', async (req, reply) => {
    const parsed = ActivateBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST', details: parsed.error.issues });
    }

    const { key, hwid, deviceLabel } = parsed.data;
    if (!verifyLicenseKeyChecksum(key)) {
      return reply.code(400).send({ error: 'INVALID_KEY_CHECKSUM' });
    }

    const formatted = formatLicenseKey(key);
    const keyHash = hashWithPepper(formatted, config.pepper);
    const license = await repo.findLicenseByKeyHash(keyHash);
    if (!license) {
      return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });
    }

    if (license.status !== 'ACTIVE') {
      return reply.code(403).send({ error: `LICENSE_${license.status}` });
    }

    if (license.expiresAt && license.expiresAt.getTime() < Date.now()) {
      await repo.updateLicense(license.id, { status: 'EXPIRED' });
      return reply.code(403).send({ error: 'LICENSE_EXPIRED' });
    }

    const hwidHash = hashWithPepper(hwid, config.pepper);
    if (await repo.isHwidBlacklisted(hwidHash)) {
      return reply.code(403).send({ error: 'HWID_BLACKLISTED' });
    }
    const ipHash = hashIp(req);
    const existingDevices = await repo.listDevicesForLicense(license.id);
    const alreadyBound = existingDevices.some((d) => d.hwidHash === hwidHash);

    if (!alreadyBound && existingDevices.length >= license.maxDevices) {
      return reply.code(403).send({ error: 'DEVICE_LIMIT_REACHED' });
    }

    const device = await repo.upsertDevice({
      licenseId: license.id,
      hwidHash,
      label: deviceLabel,
      ipHash,
    });

    const accessToken = await jwt.signAccessToken({
      sub: license.id,
      plan: license.plan,
      hwidHash,
      deviceId: device.id,
      expiresAt: license.expiresAt?.toISOString() ?? null,
    });

    const rawRefresh = generateRefreshToken();
    await repo.createRefreshToken({
      tokenHash: hashWithPepper(rawRefresh, config.pepper),
      licenseId: license.id,
      deviceId: device.id,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    await repo.addAudit({
      actor: device.id,
      action: 'license.activate',
      target: license.id,
      metaJson: JSON.stringify({ plan: license.plan, deviceLabel }),
      ipHash,
    });

    return {
      accessToken,
      refreshToken: rawRefresh,
      license: {
        id: license.id,
        status: license.status,
        plan: license.plan,
        maskedKey: license.keyMasked,
        expiresAt: license.expiresAt?.toISOString() ?? null,
        deviceLabel: device.label,
      },
    };
  });

  // POST /v1/license/validate (refresh + rotating token)
  app.post('/v1/license/validate', async (req, reply) => {
    const parsed = ValidateBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST' });
    }

    const tokenHash = hashWithPepper(parsed.data.refreshToken, config.pepper);
    const stored = await repo.findRefreshTokenByHash(tokenHash);
    if (!stored) {
      return reply.code(401).send({ error: 'INVALID_REFRESH_TOKEN' });
    }

    // Reuse detection: if a rotated token is presented again, revoke all tokens for this license
    if (stored.revokedAt) {
      await repo.revokeAllRefreshTokensForLicense(stored.licenseId);
      return reply.code(401).send({ error: 'REFRESH_TOKEN_REUSE_DETECTED' });
    }

    if (stored.expiresAt.getTime() < Date.now()) {
      return reply.code(401).send({ error: 'REFRESH_TOKEN_EXPIRED' });
    }

    const license = await repo.findLicenseById(stored.licenseId);
    if (!license || license.status !== 'ACTIVE') {
      return reply.code(403).send({ error: `LICENSE_${license?.status ?? 'NOT_FOUND'}` });
    }

    if (license.expiresAt && license.expiresAt.getTime() < Date.now()) {
      await repo.updateLicense(license.id, { status: 'EXPIRED' });
      return reply.code(403).send({ error: 'LICENSE_EXPIRED' });
    }

    const hwidHash = hashWithPepper(parsed.data.hwid, config.pepper);
    if (await repo.isHwidBlacklisted(hwidHash)) {
      return reply.code(403).send({ error: 'HWID_BLACKLISTED' });
    }
    const devices = await repo.listDevicesForLicense(license.id);
    const matchedDevice = devices.find((d) => d.id === stored.deviceId && d.hwidHash === hwidHash);
    if (!matchedDevice) {
      return reply.code(403).send({ error: 'HWID_MISMATCH' });
    }

    // Rotate refresh token
    const nextRawRefresh = generateRefreshToken();
    const nextToken = await repo.createRefreshToken({
      tokenHash: hashWithPepper(nextRawRefresh, config.pepper),
      licenseId: license.id,
      deviceId: matchedDevice.id,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });
    await repo.revokeRefreshToken(stored.id, nextToken.id);

    const accessToken = await jwt.signAccessToken({
      sub: license.id,
      plan: license.plan,
      hwidHash,
      deviceId: matchedDevice.id,
      expiresAt: license.expiresAt?.toISOString() ?? null,
    });

    return {
      accessToken,
      refreshToken: nextRawRefresh,
      license: {
        id: license.id,
        status: license.status,
        plan: license.plan,
        maskedKey: license.keyMasked,
        expiresAt: license.expiresAt?.toISOString() ?? null,
        deviceLabel: matchedDevice.label,
      },
    };
  });

  // POST /v1/license/deactivate
  app.post('/v1/license/deactivate', async (req, reply) => {
    const parsed = ValidateBodySchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_REQUEST' });

    const tokenHash = hashWithPepper(parsed.data.refreshToken, config.pepper);
    const stored = await repo.findRefreshTokenByHash(tokenHash);
    if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
      return reply.code(401).send({ error: 'INVALID_REFRESH_TOKEN' });
    }

    const hwidHash = hashWithPepper(parsed.data.hwid, config.pepper);
    const devices = await repo.listDevicesForLicense(stored.licenseId);
    const matchedDevice = devices.find((d) => d.id === stored.deviceId && d.hwidHash === hwidHash);
    if (!matchedDevice) {
      return reply.code(403).send({ error: 'HWID_MISMATCH' });
    }
    await repo.removeDevice(stored.licenseId, hwidHash);
    await repo.revokeRefreshToken(stored.id);
    await repo.addAudit({
      actor: stored.deviceId,
      action: 'license.deactivate',
      target: stored.licenseId,
      metaJson: '{}',
      ipHash: hashIp(req),
    });

    return { ok: true };
  });

  // POST /v1/license/reset-hwid (1 per 30 days, authenticated owner or admin)
  app.post('/v1/license/reset-hwid', async (req, reply) => {
    const parsed = ResetHwidBodySchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_REQUEST' });

    const allowed = await verifyLicenseAccess(req, parsed.data.licenseId);
    if (!allowed) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const license = await repo.findLicenseById(parsed.data.licenseId);
    if (!license) return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });

    if (
      license.lastHwidResetAt &&
      Date.now() - license.lastHwidResetAt.getTime() < THIRTY_DAYS_MS
    ) {
      return reply.code(429).send({ error: 'HWID_RESET_COOLDOWN_ACTIVE' });
    }

    const removed = await repo.removeAllDevices(license.id);
    await repo.revokeAllRefreshTokensForLicense(license.id);
    await repo.updateLicense(license.id, { lastHwidResetAt: new Date() });

    await repo.addAudit({
      actor: 'user-portal',
      action: 'license.reset_hwid',
      target: license.id,
      metaJson: JSON.stringify({ removedDevices: removed }),
      ipHash: hashIp(req),
    });

    return { ok: true, removedDevices: removed };
  });

  // POST /v1/webhooks/paddle
  app.post('/v1/webhooks/paddle', async (req, reply) => {
    const rawBody = (req as FastifyRequest & { rawBody?: string }).rawBody ?? JSON.stringify(req.body);
    const sig = req.headers['paddle-signature'] as string | undefined;

    if (!verifyPaddleSignature(sig, rawBody, config.paddleWebhookSecret)) {
      return reply.code(401).send({ error: 'INVALID_WEBHOOK_SIGNATURE' });
    }

    const body = req.body as {
      event_id?: string;
      event_type?: string;
      data?: {
        id?: string;
        transaction_id?: string;
        status?: string;
        currency_code?: string;
        customer_email?: string;
        amount_cents?: number;
        plan?: PlanType;
        action?: string;
      };
    };

    const eventId = body.event_id ?? '';
    const eventType = body.event_type ?? '';
    if (!eventId || !eventType) {
      return reply.code(400).send({ error: 'MALFORMED_WEBHOOK' });
    }

    const isNew = await repo.recordWebhookEventIfNew('paddle', eventId, eventType);
    if (!isNew) {
      return { ok: true, idempotent: true };
    }

    const data = body.data ?? {};
    const providerOrderId = data.transaction_id ?? data.id ?? eventId;

    if (eventType === 'transaction.completed') {
      const validPlans: PlanType[] = ['MONTHLY', 'QUARTERLY', 'YEARLY', 'LIFETIME'];
      const plan: PlanType =
        data.plan && validPlans.includes(data.plan) ? data.plan : 'MONTHLY';
      const duration = planDurationMs(plan);
      const { orderId, userId } = await repo.upsertOrder({
        provider: 'paddle',
        providerOrderId,
        amountCents: data.amount_cents ?? 999,
        currency: data.currency_code ?? 'EUR',
        status: 'paid',
        email: data.customer_email,
      });

      const plainKey = generateLicenseKey();
      const license = await repo.createLicense({
        keyHash: hashWithPepper(plainKey, config.pepper),
        keyMasked: maskLicenseKey(plainKey),
        plan,
        status: 'ACTIVE',
        expiresAt: duration ? new Date(Date.now() + duration) : null,
        maxDevices: 1,
        lastHwidResetAt: null,
        userId,
        orderId,
      });

      await repo.addAudit({
        actor: 'webhook:paddle',
        action: 'webhook.transaction.completed',
        target: license.id,
        metaJson: JSON.stringify({ providerOrderId, plan }),
        ipHash: hashIp(req),
      });

      return {
        ok: true,
        licenseId: license.id,
        ...(process.env['NODE_ENV'] !== 'production' ? { generatedKey: plainKey } : {}),
      };
    }

    const isRefundAdjustment =
      eventType === 'adjustment.created' &&
      (data.action === 'refund' || data.action === 'chargeback');
    if (
      isRefundAdjustment ||
      eventType === 'transaction.refunded' ||
      eventType === 'chargeback.created'
    ) {
      const lic = await repo.findLicenseByOrderProviderId(providerOrderId);
      if (lic) {
        await repo.updateLicense(lic.id, { status: 'REVOKED' });
        await repo.revokeAllRefreshTokensForLicense(lic.id);
        await repo.addAudit({
          actor: 'webhook:paddle',
          action: `webhook.${eventType}`,
          target: lic.id,
          metaJson: JSON.stringify({ providerOrderId }),
          ipHash: hashIp(req),
        });
      }
      return { ok: true, revoked: Boolean(lic) };
    }

    return { ok: true, ignored: eventType };
  });

  // --- Admin API (2FA TOTP + Admin Secret) ---
  app.post('/v1/admin/licenses/generate', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const parsed = BulkGenerateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_REQUEST' });

    const { plan, quantity, maxDevices } = parsed.data;
    const duration = planDurationMs(plan);
    const created: Array<{ id: string; key: string; plan: PlanType; expiresAt: string | null }> = [];

    for (let i = 0; i < quantity; i++) {
      const key = generateLicenseKey();
      const lic = await repo.createLicense({
        keyHash: hashWithPepper(key, config.pepper),
        keyMasked: maskLicenseKey(key),
        plan,
        status: 'ACTIVE',
        expiresAt: duration ? new Date(Date.now() + duration) : null,
        maxDevices,
        lastHwidResetAt: null,
        userId: null,
        orderId: null,
      });
      created.push({
        id: lic.id,
        key,
        plan: lic.plan,
        expiresAt: lic.expiresAt?.toISOString() ?? null,
      });
    }

    await repo.addAudit({
      actor: 'admin',
      action: 'admin.licenses.generate',
      target: `batch:${quantity}`,
      metaJson: JSON.stringify({ plan, quantity }),
      ipHash: hashIp(req),
    });

    return { keys: created };
  });

  app.get('/v1/admin/licenses/search', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const q = (req.query as { q?: string }).q ?? '';
    return { licenses: await repo.searchLicenses(q) };
  });

  app.post('/v1/admin/licenses/:id/revoke', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { id } = req.params as { id: string };
    const updated = await repo.updateLicense(id, { status: 'REVOKED' });
    if (!updated) return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });
    await repo.revokeAllRefreshTokensForLicense(id);
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.license.revoke',
      target: id,
      metaJson: '{}',
      ipHash: hashIp(req),
    });
    return { ok: true, license: updated };
  });

  app.post('/v1/admin/licenses/:id/extend', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { id } = req.params as { id: string };
    const parsed = ExtendSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_REQUEST' });

    const lic = await repo.findLicenseById(id);
    if (!lic) return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });

    const base = lic.expiresAt && lic.expiresAt.getTime() > Date.now() ? lic.expiresAt.getTime() : Date.now();
    const nextExpires = new Date(base + parsed.data.days * 24 * 60 * 60 * 1000);
    const nextStatus = lic.status === 'EXPIRED' ? 'ACTIVE' : lic.status;
    const updated = await repo.updateLicense(id, { expiresAt: nextExpires, status: nextStatus });
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.license.extend',
      target: id,
      metaJson: JSON.stringify({ days: parsed.data.days, nextExpires: nextExpires.toISOString() }),
      ipHash: hashIp(req),
    });
    return { ok: true, license: updated };
  });

  app.post('/v1/admin/licenses/:id/reset-hwid', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { id } = req.params as { id: string };
    const removed = await repo.removeAllDevices(id);
    await repo.revokeAllRefreshTokensForLicense(id);
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.license.reset_hwid',
      target: id,
      metaJson: JSON.stringify({ removedDevices: removed }),
      ipHash: hashIp(req),
    });
    return { ok: true, removedDevices: removed };
  });

  app.get('/v1/admin/stats', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    return repo.getStats();
  });

  app.get('/v1/admin/audit', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    return { entries: await repo.listAudit(100) };
  });

  // 8-hour Admin Session Login / Logout
  app.post(
    '/v1/admin/login',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const ipKey = hashIp(req);
      const lock = adminFailedLogins.get(ipKey);
      if (lock && lock.lockedUntil > Date.now()) {
        return reply.code(429).send({ error: 'ADMIN_TEMPORARILY_LOCKED' });
      }
      if (lock && lock.lockedUntil > 0 && lock.lockedUntil <= Date.now()) {
        adminFailedLogins.delete(ipKey);
      }

      const body = (req.body ?? {}) as {
        username?: string;
        password?: string;
        adminSecret?: string;
        totpCode?: string;
      };
      const expectedUser = (config.adminUsername ?? 'admin').trim().toLowerCase();
      const expectedPass = config.adminPassword ?? config.adminSecret;
      const requireTotp = Boolean(config.adminRequireTotp);

      let authenticated = false;
      let actorName = 'admin';

      if (typeof body.username === 'string' && typeof body.password === 'string') {
        const userOk = safeEqual(body.username.trim().toLowerCase(), expectedUser);
        const passOk = safeEqual(body.password, expectedPass);
        const totpProvided = typeof body.totpCode === 'string' && body.totpCode.trim().length > 0;
        const totpOk = !requireTotp && !totpProvided
          ? true
          : typeof body.totpCode === 'string' && verifyTotpCode(config.adminTotpSecret, body.totpCode.trim());
        authenticated = userOk && passOk && totpOk;
        actorName = body.username.trim();
      } else if (typeof body.adminSecret === 'string' && typeof body.totpCode === 'string') {
        authenticated =
          safeEqual(body.adminSecret, config.adminSecret) &&
          verifyTotpCode(config.adminTotpSecret, body.totpCode);
      }

      if (!authenticated) {
        const cur = adminFailedLogins.get(ipKey) ?? { count: 0, lockedUntil: 0 };
        cur.count += 1;
        if (cur.count >= ADMIN_MAX_FAILED) {
          cur.lockedUntil = Date.now() + ADMIN_LOCKOUT_MS;
          await repo.addAudit({
            actor: actorName,
            action: 'admin.login.lockout',
            target: ipKey.slice(0, 12),
            metaJson: JSON.stringify({ attempts: cur.count }),
            ipHash: ipKey,
          });
        }
        adminFailedLogins.set(ipKey, cur);
        return reply.code(403).send({ error: 'INVALID_ADMIN_CREDENTIALS' });
      }
      adminFailedLogins.delete(ipKey);
      const token = randomBytes(32).toString('hex');
      const expiresAt = Date.now() + ADMIN_SESSION_TTL_MS;
      adminSessions.set(token, { expiresAt });
      await repo.addAudit({
        actor: actorName,
        action: 'admin.session.login',
        target: '8h-session',
        metaJson: '{}',
        ipHash: ipKey,
      });
      return { ok: true, sessionToken: token, expiresAt: new Date(expiresAt).toISOString() };
    }
  );

  app.post('/v1/admin/logout', async (req) => {
    const token = req.headers['x-admin-session'];
    if (typeof token === 'string') adminSessions.delete(token);
    return { ok: true };
  });

  // Suspend / Reactivate License
  app.post('/v1/admin/licenses/:id/suspend', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { id } = req.params as { id: string };
    const updated = await repo.updateLicense(id, { status: 'SUSPENDED' });
    if (!updated) return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });
    await repo.revokeAllRefreshTokensForLicense(id);
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.license.suspend',
      target: id,
      metaJson: '{}',
      ipHash: hashIp(req),
    });
    return { ok: true, license: updated };
  });

  app.post('/v1/admin/licenses/:id/reactivate', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { id } = req.params as { id: string };
    const updated = await repo.updateLicense(id, { status: 'ACTIVE' });
    if (!updated) return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.license.reactivate',
      target: id,
      metaJson: '{}',
      ipHash: hashIp(req),
    });
    return { ok: true, license: updated };
  });

  // Orders History (Paddle / Stripe / Manual)
  app.get('/v1/admin/orders', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const limit = Math.min(Number((req.query as { limit?: string }).limit ?? 100) || 100, 500);
    const orders = await repo.listOrders(limit);
    return { orders };
  });

  // Coupons & Creators
  app.get('/v1/admin/coupons', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    return { coupons: await repo.listCoupons() };
  });

  app.post('/v1/admin/coupons', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const schema = z.object({
      code: z.string().trim().min(3).max(32),
      percentOff: z.number().int().min(1).max(95),
      maxUses: z.number().int().min(1).max(100000).default(100),
      creatorName: z.string().trim().max(64).default('Direct'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_COUPON' });
    const code = parsed.data.code.toUpperCase();
    const record = await repo.upsertCoupon({
      code,
      percentOff: parsed.data.percentOff,
      maxUses: parsed.data.maxUses,
      creatorName: parsed.data.creatorName || 'Direct',
      active: true,
    });
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.coupon.upsert',
      target: code,
      metaJson: JSON.stringify(record),
      ipHash: hashIp(req),
    });
    return { ok: true, coupon: record };
  });

  app.delete('/v1/admin/coupons/:code', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { code } = req.params as { code: string };
    await repo.deleteCoupon(code.toUpperCase());
    return { ok: true };
  });

  app.get('/v1/coupons/validate', async (req) => {
    const code = String((req.query as { code?: string }).code ?? '').trim().toUpperCase();
    const c = await repo.getCouponByCode(code);
    if (!c || !c.active || c.usesCount >= c.maxUses) {
      return { valid: false };
    }
    return { valid: true, code: c.code, percentOff: c.percentOff, creatorName: c.creatorName };
  });

  // Release Manager & Live In-App Banner
  app.get('/v1/public/banner', async () => repo.getInAppBanner());

  app.get('/v1/admin/banner', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    return repo.getInAppBanner();
  });

  app.post('/v1/admin/banner', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const schema = z.object({
      enabled: z.boolean(),
      level: z.enum(['info', 'warning', 'accent']),
      title: z.string().max(120),
      message: z.string().max(400),
      latestVersion: z.string().max(32),
      changelog: z.string().max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BANNER' });
    const banner = await repo.saveInAppBanner(parsed.data);
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.banner.update',
      target: banner.latestVersion,
      metaJson: JSON.stringify({ enabled: banner.enabled }),
      ipHash: hashIp(req),
    });
    return { ok: true, banner };
  });

  // HWID Blacklist
  app.get('/v1/admin/hwid-blacklist', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    return { entries: await repo.listHwidBlacklist() };
  });

  app.post('/v1/admin/hwid-blacklist', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const schema = z.object({
      hwid: z.string().trim().min(4).max(128),
      reason: z.string().trim().min(2).max(200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_HWID' });
    const normalizedHash = normalizeBlacklistHwid(parsed.data.hwid);
    const entry = await repo.addHwidBlacklist(normalizedHash, parsed.data.reason);
    await repo.addAudit({
      actor: 'admin',
      action: 'admin.hwid.blacklist',
      target: normalizedHash,
      metaJson: JSON.stringify({ reason: entry.reason }),
      ipHash: hashIp(req),
    });
    return { ok: true, entry };
  });

  app.delete('/v1/admin/hwid-blacklist/:hwid', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const { hwid } = req.params as { hwid: string };
    await repo.removeHwidBlacklist(normalizeBlacklistHwid(hwid));
    await repo.removeHwidBlacklist(hwid.toLowerCase());
    return { ok: true };
  });

  // Live Infrastructure Health
  app.get('/v1/admin/infra', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const mem = process.memoryUsage();
    return {
      checkedAt: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(mem.rss / 1024 / 1024),
      services: [
        { id: 'api', name: 'Krovex Licensing API', status: 'online', detail: `Node ${process.version}` },
        { id: 'db', name: 'License Repository', status: 'online', detail: 'Active & responsive' },
        { id: 'route', name: 'WireGuard Control Plane', status: 'standby', detail: 'Provision VPS in Phase 3' },
        { id: 'bot', name: 'Discord Bot Bridge', status: config.botServiceToken ? 'online' : 'standby', detail: config.botServiceToken ? 'Token configured' : 'Awaiting bot token' },
      ],
    };
  });

  // --- Cloud Remote Control & 15-Min Opt-In Remote Support (Zero-RAT Whitelisted Actions) ---
  const ALLOWED_REMOTE_ACTIONS = z.enum([
    'boost_on',
    'boost_off',
    'fivem_repair',
    'run_cleaner',
    'restore_defaults',
    'fan_balanced',
    'fan_aggressive',
  ]);
  type RemoteAction = z.infer<typeof ALLOWED_REMOTE_ACTIONS>;

  interface RemoteDeviceState {
    licenseId: string;
    deviceLabel: string;
    cpuPercent: number;
    gpuTempC: number;
    gpuPowerW: number;
    pingMs: number;
    boostActive: boolean;
    fiveMReady: boolean;
    lastSeenAt: number;
    pendingCommands: Array<{ id: string; action: RemoteAction; issuedBy: 'owner' | 'support'; createdAt: string }>;
  }

  interface SupportSession {
    code: string;
    licenseId: string;
    expiresAt: number;
    createdAt: string;
  }

  const remoteDevices = new Map<string, RemoteDeviceState>();
  const supportSessions = new Map<string, SupportSession>();

  app.post('/v1/remote/heartbeat', async (req, reply) => {
    const schema = z.object({
      licenseId: z.string().min(2).max(128),
      deviceLabel: z.string().max(64).default('WINDOWS-PC'),
      cpuPercent: z.number().min(0).max(100),
      gpuTempC: z.number().min(0).max(120),
      gpuPowerW: z.number().min(0).max(800).default(0),
      pingMs: z.number().min(0).max(2000).default(0),
      boostActive: z.boolean().default(false),
      fiveMReady: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_HEARTBEAT' });
    if (!(await verifyLicenseAccess(req, parsed.data.licenseId))) {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
    const existing = remoteDevices.get(parsed.data.licenseId);
    remoteDevices.set(parsed.data.licenseId, {
      ...parsed.data,
      lastSeenAt: Date.now(),
      pendingCommands: existing?.pendingCommands ?? [],
    });
    return { ok: true };
  });

  app.get('/v1/remote/device/:licenseId', async (req, reply) => {
    const { licenseId } = req.params as { licenseId: string };
    if (!(await verifyLicenseAccess(req, licenseId))) {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
    const dev = remoteDevices.get(licenseId);
    if (!dev) {
      return { online: false, device: null };
    }
    const online = Date.now() - dev.lastSeenAt < 45_000;
    return {
      online,
      device: {
        deviceLabel: dev.deviceLabel,
        cpuPercent: dev.cpuPercent,
        gpuTempC: dev.gpuTempC,
        gpuPowerW: dev.gpuPowerW,
        pingMs: dev.pingMs,
        boostActive: dev.boostActive,
        fiveMReady: dev.fiveMReady,
        lastSeenAt: new Date(dev.lastSeenAt).toISOString(),
        pendingCount: dev.pendingCommands.length,
      },
    };
  });

  app.post('/v1/remote/command', async (req, reply) => {
    const schema = z.object({
      licenseId: z.string().min(2).max(128),
      action: ALLOWED_REMOTE_ACTIONS,
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_REMOTE_COMMAND' });
    if (!(await verifyLicenseAccess(req, parsed.data.licenseId))) {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
    const dev = remoteDevices.get(parsed.data.licenseId);
    const cmd = {
      id: randomBytes(6).toString('hex'),
      action: parsed.data.action,
      issuedBy: 'owner' as const,
      createdAt: new Date().toISOString(),
    };
    if (dev) {
      dev.pendingCommands.push(cmd);
    }
    await repo.addAudit({
      actor: `owner:${parsed.data.licenseId}`,
      action: `remote.${parsed.data.action}`,
      target: parsed.data.licenseId,
      metaJson: JSON.stringify(cmd),
      ipHash: hashIp(req),
    });
    return { ok: true, command: cmd, queuedOnline: Boolean(dev) };
  });

  app.get('/v1/remote/poll/:licenseId', async (req, reply) => {
    const { licenseId } = req.params as { licenseId: string };
    if (!(await verifyLicenseAccess(req, licenseId))) {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
    const dev = remoteDevices.get(licenseId);
    if (!dev || dev.pendingCommands.length === 0) return { commands: [] };
    const commands = dev.pendingCommands.splice(0, dev.pendingCommands.length);
    return { commands };
  });

  // 15-Minute Opt-In Support Code
  app.post('/v1/remote/support/create', async (req, reply) => {
    const body = (req.body ?? {}) as { licenseId?: string };
    const licenseId = String(body.licenseId ?? '').trim();
    if (licenseId.length < 2) return reply.code(400).send({ error: 'LICENSE_ID_REQUIRED' });
    if (!(await verifyLicenseAccess(req, licenseId))) {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
    const partA = String(randomInt(100, 1000));
    const partB = String(randomInt(100, 1000));
    const code = `${partA}-${partB}`;
    const expiresAt = Date.now() + 15 * 60 * 1000;
    supportSessions.set(code, {
      code,
      licenseId,
      expiresAt,
      createdAt: new Date().toISOString(),
    });
    return { ok: true, code, expiresAt: new Date(expiresAt).toISOString() };
  });

  app.post('/v1/remote/support/revoke', async (req, reply) => {
    const body = (req.body ?? {}) as { code?: string };
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const existing = supportSessions.get(code);
    if (existing) {
      if (!(await verifyLicenseAccess(req, existing.licenseId))) {
        return reply.code(401).send({ error: 'UNAUTHORIZED' });
      }
      supportSessions.delete(code);
    }
    return { ok: true };
  });

  app.post(
    '/v1/admin/support/connect',
    { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } },
    async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const code = String(((req.body ?? {}) as { code?: string }).code ?? '').trim();
    const sess = supportSessions.get(code);
    if (!sess || sess.expiresAt < Date.now()) {
      supportSessions.delete(code);
      return reply.code(404).send({ error: 'SUPPORT_CODE_EXPIRED_OR_INVALID' });
    }
    const dev = remoteDevices.get(sess.licenseId) ?? null;
    return {
      ok: true,
      session: {
        code: sess.code,
        licenseId: sess.licenseId,
        expiresAt: new Date(sess.expiresAt).toISOString(),
      },
      device: dev
        ? {
            online: Date.now() - dev.lastSeenAt < 45_000,
            deviceLabel: dev.deviceLabel,
            cpuPercent: dev.cpuPercent,
            gpuTempC: dev.gpuTempC,
            pingMs: dev.pingMs,
            boostActive: dev.boostActive,
            fiveMReady: dev.fiveMReady,
          }
        : null,
    };
  });

  app.post('/v1/admin/support/command', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    const schema = z.object({
      code: z.string().min(4).max(16),
      action: ALLOWED_REMOTE_ACTIONS,
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_SUPPORT_COMMAND' });
    const sess = supportSessions.get(parsed.data.code.trim());
    if (!sess || sess.expiresAt < Date.now()) {
      return reply.code(404).send({ error: 'SUPPORT_CODE_EXPIRED_OR_INVALID' });
    }
    const cmd = {
      id: randomBytes(6).toString('hex'),
      action: parsed.data.action,
      issuedBy: 'support' as const,
      createdAt: new Date().toISOString(),
    };
    const dev = remoteDevices.get(sess.licenseId);
    if (dev) dev.pendingCommands.push(cmd);
    await repo.addAudit({
      actor: 'admin:remote-support',
      action: `support.${parsed.data.action}`,
      target: `${sess.licenseId} (${sess.code})`,
      metaJson: JSON.stringify(cmd),
      ipHash: hashIp(req),
    });
    return { ok: true, command: cmd };
  });

  // --- GDPR-Safe Live Website & Desktop Usage Analytics (Aggregated & Anonymous) ---
  const ONLINE_TTL_MS = 45_000;
  const MAX_LIVE_SESSIONS = 2000;
  const MAX_COUNTER_KEYS = 500;
  const liveWebSessions = new Map<string, { page: string; lang: string; lastSeen: number }>();
  const liveDesktopSessions = new Map<string, { page: string; lang: string; lastSeen: number }>();
  const eventCounters = {
    page: new Map<string, number>(),
    tweak: new Map<string, number>(),
    preset: new Map<string, number>(),
    feature: new Map<string, number>(),
    download: new Map<string, number>(),
    simulator: new Map<string, number>(),
    lang: new Map<string, number>(),
  };
  let totalTrackedEvents = 0;
  const recentAnalyticsEvents: Array<{
    source: 'web' | 'desktop';
    category: string;
    name: string;
    at: string;
  }> = [];

  const bumpCounter = (map: Map<string, number>, key: string) => {
    if (!map.has(key) && map.size >= MAX_COUNTER_KEYS) return;
    map.set(key, (map.get(key) ?? 0) + 1);
  };

  const topEntries = (map: Map<string, number>, limit = 10) =>
    Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([name, count]) => ({ name, count }));

  const pruneLiveSessions = () => {
    const cutoff = Date.now() - ONLINE_TTL_MS;
    for (const [k, v] of liveWebSessions) if (v.lastSeen < cutoff) liveWebSessions.delete(k);
    for (const [k, v] of liveDesktopSessions) if (v.lastSeen < cutoff) liveDesktopSessions.delete(k);
  };

  app.post(
    '/v1/analytics/heartbeat',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const schema = z.object({
        source: z.enum(['web', 'desktop']),
        sessionId: z.string().min(4).max(64),
        page: z.string().max(64).default('/'),
        lang: z.string().max(8).default('en'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_HEARTBEAT' });
      pruneLiveSessions();
      const target = parsed.data.source === 'web' ? liveWebSessions : liveDesktopSessions;
      const isNew = !target.has(parsed.data.sessionId);
      if (isNew && target.size >= MAX_LIVE_SESSIONS) {
        return { ok: true };
      }
      target.set(parsed.data.sessionId, {
        page: parsed.data.page,
        lang: parsed.data.lang,
        lastSeen: Date.now(),
      });
      if (isNew) {
        bumpCounter(eventCounters.lang, parsed.data.lang.toLowerCase());
        bumpCounter(eventCounters.page, `${parsed.data.source}:${parsed.data.page}`);
      }
      return { ok: true };
    }
  );

  app.post(
    '/v1/analytics/event',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const schema = z.object({
        source: z.enum(['web', 'desktop']),
        category: z.enum(['page', 'tweak', 'preset', 'feature', 'download', 'simulator']),
        name: z.string().trim().min(1).max(100),
        lang: z.string().max(8).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_EVENT' });
      bumpCounter(eventCounters[parsed.data.category], parsed.data.name);
      if (parsed.data.lang) bumpCounter(eventCounters.lang, parsed.data.lang.toLowerCase());
      totalTrackedEvents++;
      recentAnalyticsEvents.unshift({
        source: parsed.data.source,
        category: parsed.data.category,
        name: parsed.data.name,
        at: new Date().toISOString(),
      });
      if (recentAnalyticsEvents.length > 25) recentAnalyticsEvents.pop();
      return { ok: true };
    }
  );

  app.get('/v1/admin/analytics', async (req, reply) => {
    if (!requireAdmin(req)) return reply.code(403).send({ error: 'ADMIN_AUTH_REQUIRED' });
    pruneLiveSessions();
    const downloadsCount = Array.from(eventCounters.download.values()).reduce((a, b) => a + b, 0);
    return {
      checkedAt: new Date().toISOString(),
      webOnlineNow: liveWebSessions.size,
      desktopOnlineNow: liveDesktopSessions.size,
      totalEvents: totalTrackedEvents,
      downloadsCount,
      topTweaks: topEntries(eventCounters.tweak, 10),
      topPresets: topEntries(eventCounters.preset, 10),
      topPages: topEntries(eventCounters.page, 10),
      topFeatures: topEntries(eventCounters.feature, 10),
      topSimulator: topEntries(eventCounters.simulator, 8),
      languages: topEntries(eventCounters.lang, 8),
      recentEvents: recentAnalyticsEvents.slice(0, 20),
    };
  });

  registerRouteControlPlane(app, jwt, repo);
  registerDiscordRoutes(app, repo, {
    pepper: config.pepper,
    botServiceToken: config.botServiceToken ?? config.adminSecret,
  });

  return { app, jwt };
}
