import { PrismaClient } from '@prisma/client';
import { buildApp } from './app.js';
import { InMemoryLicenseRepository, PrismaLicenseRepository } from './repository.js';

const port = Number.parseInt(process.env['PORT'] ?? '4000', 10);
const host = process.env['HOST'] ?? '0.0.0.0';

const useDatabase = Boolean(process.env['DATABASE_URL']);
const repo = useDatabase
  ? new PrismaLicenseRepository(new PrismaClient())
  : new InMemoryLicenseRepository();

const isProd = process.env['NODE_ENV'] === 'production';

function requireSecret(envName: string, devFallback: string): string {
  const val = process.env[envName]?.trim();
  if (val) return val;
  if (isProd) {
    throw new Error(`[Krovex API] Missing required production environment variable: ${envName}`);
  }
  return devFallback;
}

const jwtPrivateKeyPem = process.env['JWT_PRIVATE_KEY_PEM']?.replace(/\\n/g, '\n');
const jwtPublicKeyPem = process.env['JWT_PUBLIC_KEY_PEM']?.replace(/\\n/g, '\n');
if (isProd && (!jwtPrivateKeyPem || !jwtPublicKeyPem)) {
  throw new Error('[Krovex API] Missing JWT_PRIVATE_KEY_PEM / JWT_PUBLIC_KEY_PEM in production');
}

const { app } = await buildApp(repo, {
  pepper: requireSecret('SERVER_PEPPER', 'dev-pepper-do-not-use-in-prod'),
  paddleWebhookSecret: requireSecret('PADDLE_WEBHOOK_SECRET', 'dev-paddle-secret'),
  adminSecret: requireSecret('ADMIN_API_SECRET', 'dev-admin-secret'),
  adminTotpSecret: requireSecret('ADMIN_TOTP_SECRET', 'JBSWY3DPEHPK3PXP'),
  adminUsername: process.env['ADMIN_USERNAME']?.trim() || 'gabryimp',
  adminPassword: process.env['ADMIN_PASSWORD']?.trim() || undefined,
  adminRequireTotp: process.env['ADMIN_REQUIRE_TOTP'] === 'true',
  botServiceToken: requireSecret('BOT_SERVICE_TOKEN', 'dev-bot-service-token'),
  jwtPrivateKeyPem,
  jwtPublicKeyPem,
  enableSwagger: !isProd || process.env['ENABLE_SWAGGER'] === 'true',
});

await app.listen({ port, host });
console.log(`Krovex API listening on http://${host}:${port} (docs: ${!isProd ? '/docs' : 'disabled'}, storage: ${useDatabase ? 'PostgreSQL' : 'InMemory'})`);
