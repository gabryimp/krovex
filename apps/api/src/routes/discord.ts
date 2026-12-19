import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { formatLicenseKey, hashWithPepper, verifyLicenseKeyChecksum } from '../security/keys.js';
import type { LicenseRepository } from '../repository.js';

const RedeemSchema = z.object({
  key: z.string().min(16).max(32),
  discordId: z.string().min(5).max(32),
  discordTag: z.string().min(1).max(64).optional(),
});

export function registerDiscordRoutes(
  app: FastifyInstance,
  repo: LicenseRepository,
  options: { pepper: string; botServiceToken: string }
): void {
  const requireBot = (tokenHeader: string | string[] | undefined): boolean => {
    if (typeof tokenHeader !== 'string' || tokenHeader.length === 0 || !options.botServiceToken) return false;
    const a = createHash('sha256').update(tokenHeader).digest();
    const b = createHash('sha256').update(options.botServiceToken).digest();
    return timingSafeEqual(a, b);
  };

  app.post('/v1/discord/redeem', async (req, reply) => {
    if (!requireBot(req.headers['x-bot-token'])) {
      return reply.code(403).send({ error: 'BOT_AUTH_REQUIRED' });
    }

    const parsed = RedeemSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST' });
    }

    if (!verifyLicenseKeyChecksum(parsed.data.key)) {
      return reply.code(400).send({ error: 'INVALID_KEY_CHECKSUM' });
    }

    const keyHash = hashWithPepper(formatLicenseKey(parsed.data.key), options.pepper);
    const license = await repo.findLicenseByKeyHash(keyHash);
    if (!license) return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });
    if (license.status !== 'ACTIVE') {
      return reply.code(403).send({ error: `LICENSE_${license.status}` });
    }
    if (license.expiresAt && license.expiresAt.getTime() < Date.now()) {
      await repo.updateLicense(license.id, { status: 'EXPIRED' });
      return reply.code(403).send({ error: 'LICENSE_EXPIRED' });
    }
    const existingOwner = await repo.findDiscordLinkByLicenseId(license.id);
    if (existingOwner && existingOwner.discordId !== parsed.data.discordId) {
      return reply.code(409).send({ error: 'KEY_ALREADY_CLAIMED_BY_ANOTHER_USER' });
    }

    await repo.upsertDiscordLink(parsed.data.discordId, license.id);

    await repo.addAudit({
      actor: `discord:${parsed.data.discordId}`,
      action: 'discord.redeem',
      target: license.id,
      metaJson: JSON.stringify({ discordTag: parsed.data.discordTag ?? '' }),
      ipHash: 'discord-bot',
    });

    return {
      ok: true,
      license: {
        id: license.id,
        plan: license.plan,
        status: license.status,
        maskedKey: license.keyMasked,
        expiresAt: license.expiresAt?.toISOString() ?? null,
      },
    };
  });

  app.get('/v1/discord/status/:discordId', async (req, reply) => {
    if (!requireBot(req.headers['x-bot-token'])) {
      return reply.code(403).send({ error: 'BOT_AUTH_REQUIRED' });
    }

    const { discordId } = req.params as { discordId: string };
    const link = await repo.findDiscordLinkByDiscordId(discordId);
    if (!link) return reply.code(404).send({ error: 'NO_LINKED_LICENSE' });

    const license = await repo.findLicenseById(link.licenseId);
    if (!license) return reply.code(404).send({ error: 'LICENSE_NOT_FOUND' });

    const devices = await repo.listDevicesForLicense(license.id);
    return {
      ok: true,
      license: {
        id: license.id,
        plan: license.plan,
        status: license.status,
        maskedKey: license.keyMasked,
        expiresAt: license.expiresAt?.toISOString() ?? null,
        devicesCount: devices.length,
        maxDevices: license.maxDevices,
      },
    };
  });
}
