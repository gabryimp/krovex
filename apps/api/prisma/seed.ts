import { PrismaClient } from '@prisma/client';
import { generateLicenseKey, hashWithPepper, maskLicenseKey } from '../src/security/keys.js';

const prisma = new PrismaClient();
const pepper = process.env['SERVER_PEPPER'] ?? 'dev-pepper-do-not-use-in-prod';

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: 'admin@krovex.gg' },
    update: {},
    create: {
      email: 'admin@krovex.gg',
      role: 'ADMIN',
      totpEnabled: true,
      totpSecret: process.env['ADMIN_TOTP_SECRET'] ?? 'JBSWY3DPEHPK3PXP',
    },
  });

  await prisma.appVersion.upsert({
    where: { version_channel: { version: '0.1.0', channel: 'stable' } },
    update: {},
    create: {
      version: '0.1.0',
      channel: 'stable',
      notes: 'Initial Krovex release',
      minRequiredVersion: '0.1.0',
      downloadUrl: 'https://downloads.krovex.gg/Krovex-Setup-0.1.0.exe',
      sha256: '0000000000000000000000000000000000000000000000000000000000000000',
    },
  });

  const demoKey = generateLicenseKey();
  const keyHash = hashWithPepper(demoKey, pepper);

  await prisma.license.create({
    data: {
      keyHash,
      keyMasked: maskLicenseKey(demoKey),
      plan: 'YEARLY',
      status: 'ACTIVE',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      maxDevices: 1,
      userId: admin.id,
    },
  });

  console.log('Seed completed.');
  console.log('Admin email:', admin.email);
  console.log('Generated demo license key:', demoKey);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
