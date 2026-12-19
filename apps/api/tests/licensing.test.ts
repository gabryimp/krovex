import { createHmac } from 'crypto';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { InMemoryLicenseRepository } from '../src/repository.js';
import { generateTotpCode } from '../src/security/totp.js';

const TEST_CONFIG = {
  pepper: 'test-pepper-0123456789abcdef',
  paddleWebhookSecret: 'pdl_test_secret_12345',
  adminSecret: 'test-admin-secret',
  adminTotpSecret: 'JBSWY3DPEHPK3PXP',
  enableSwagger: false,
};

function signPaddle(rawBody: string, secret: string): string {
  const ts = Math.floor(Date.now() / 1000);
  const h1 = createHmac('sha256', secret).update(`${ts}:${rawBody}`).digest('hex');
  return `ts=${ts};h1=${h1}`;
}

describe('Krovex Licensing API integration', () => {
  it('enforces Admin 2FA TOTP, generates keys, activates, validates with rotation, and detects refresh token reuse', async () => {
    const repo = new InMemoryLicenseRepository();
    const { app, jwt } = await buildApp(repo, TEST_CONFIG);

    // 1. Admin without TOTP is rejected
    const forbidden = await app.inject({
      method: 'POST',
      url: '/v1/admin/licenses/generate',
      headers: { 'x-admin-secret': TEST_CONFIG.adminSecret, 'x-admin-totp': '000000' },
      payload: { plan: 'YEARLY', quantity: 1 },
    });
    expect(forbidden.statusCode).toBe(403);

    // 2. Admin with valid TOTP generates a key
    const totp = generateTotpCode(TEST_CONFIG.adminTotpSecret);
    const genRes = await app.inject({
      method: 'POST',
      url: '/v1/admin/licenses/generate',
      headers: { 'x-admin-secret': TEST_CONFIG.adminSecret, 'x-admin-totp': totp },
      payload: { plan: 'YEARLY', quantity: 1, maxDevices: 1 },
    });
    expect(genRes.statusCode).toBe(200);
    const { keys } = genRes.json() as { keys: Array<{ id: string; key: string }> };
    const licenseKey = keys[0]!.key;

    // 3. Activate on Device A
    const actA = await app.inject({
      method: 'POST',
      url: '/v1/license/activate',
      payload: { key: licenseKey, hwid: 'HWID-DEVICE-AAAA-1111', appVersion: '0.1.0', deviceLabel: 'PC-A' },
    });
    expect(actA.statusCode).toBe(200);
    const actABody = actA.json() as { accessToken: string; refreshToken: string; license: { id: string } };
    const claims = await jwt.verifyAccessToken(actABody.accessToken);
    expect(claims.sub).toBe(actABody.license.id);
    expect(claims.plan).toBe('YEARLY');

    // 4. Device B is blocked by maxDevices=1
    const actB = await app.inject({
      method: 'POST',
      url: '/v1/license/activate',
      payload: { key: licenseKey, hwid: 'HWID-DEVICE-BBBB-2222', appVersion: '0.1.0', deviceLabel: 'PC-B' },
    });
    expect(actB.statusCode).toBe(403);
    expect(actB.json().error).toBe('DEVICE_LIMIT_REACHED');

    // 5. Validate rotates refresh token
    const val1 = await app.inject({
      method: 'POST',
      url: '/v1/license/validate',
      payload: { refreshToken: actABody.refreshToken, hwid: 'HWID-DEVICE-AAAA-1111' },
    });
    expect(val1.statusCode).toBe(200);
    const val1Body = val1.json() as { refreshToken: string };
    expect(val1Body.refreshToken).not.toBe(actABody.refreshToken);

    // 6. Reusing old refresh token triggers reuse detection and revokes family
    const reuse = await app.inject({
      method: 'POST',
      url: '/v1/license/validate',
      payload: { refreshToken: actABody.refreshToken, hwid: 'HWID-DEVICE-AAAA-1111' },
    });
    expect(reuse.statusCode).toBe(401);
    expect(reuse.json().error).toBe('REFRESH_TOKEN_REUSE_DETECTED');

    // Newer token in the same family is now also revoked
    const afterReuse = await app.inject({
      method: 'POST',
      url: '/v1/license/validate',
      payload: { refreshToken: val1Body.refreshToken, hwid: 'HWID-DEVICE-AAAA-1111' },
    });
    expect(afterReuse.statusCode).toBe(401);

    await app.close();
  });

  it('handles deactivate, HWID reset 30-day cooldown, and admin revoke', async () => {
    const repo = new InMemoryLicenseRepository();
    const { app } = await buildApp(repo, TEST_CONFIG);
    const totp = generateTotpCode(TEST_CONFIG.adminTotpSecret);

    const genRes = await app.inject({
      method: 'POST',
      url: '/v1/admin/licenses/generate',
      headers: { 'x-admin-secret': TEST_CONFIG.adminSecret, 'x-admin-totp': totp },
      payload: { plan: 'MONTHLY', quantity: 1 },
    });
    const { id: licenseId, key } = genRes.json().keys[0] as { id: string; key: string };

    const act1 = await app.inject({
      method: 'POST',
      url: '/v1/license/activate',
      payload: { key, hwid: 'HWID-FIRST-DEVICE', appVersion: '0.1.0' },
    });
    const rt1 = act1.json().refreshToken as string;

    // Deactivate frees slot
    const deact = await app.inject({
      method: 'POST',
      url: '/v1/license/deactivate',
      payload: { refreshToken: rt1, hwid: 'HWID-FIRST-DEVICE' },
    });
    expect(deact.statusCode).toBe(200);

    // Second device can now activate
    const act2 = await app.inject({
      method: 'POST',
      url: '/v1/license/activate',
      payload: { key, hwid: 'HWID-SECOND-DEVICE', appVersion: '0.1.0' },
    });
    expect(act2.statusCode).toBe(200);

    // Unauthenticated reset HWID is rejected
    const resetUnauth = await app.inject({
      method: 'POST',
      url: '/v1/license/reset-hwid',
      payload: { licenseId },
    });
    expect(resetUnauth.statusCode).toBe(401);

    // Authenticated Reset HWID works once, then enforces 30-day cooldown
    const reset1 = await app.inject({
      method: 'POST',
      url: '/v1/license/reset-hwid',
      headers: { authorization: `Bearer ${act2.json().accessToken as string}` },
      payload: { licenseId },
    });
    expect(reset1.statusCode).toBe(200);

    const reset2 = await app.inject({
      method: 'POST',
      url: '/v1/license/reset-hwid',
      headers: { authorization: `Bearer ${act2.json().accessToken as string}` },
      payload: { licenseId },
    });
    expect(reset2.statusCode).toBe(429);

    // Admin revoke blocks future activation
    const rev = await app.inject({
      method: 'POST',
      url: `/v1/admin/licenses/${licenseId}/revoke`,
      headers: { 'x-admin-secret': TEST_CONFIG.adminSecret, 'x-admin-totp': totp },
    });
    expect(rev.statusCode).toBe(200);

    const actAfterRevoke = await app.inject({
      method: 'POST',
      url: '/v1/license/activate',
      payload: { key, hwid: 'HWID-THIRD-DEVICE', appVersion: '0.1.0' },
    });
    expect(actAfterRevoke.statusCode).toBe(403);
    expect(actAfterRevoke.json().error).toBe('LICENSE_REVOKED');

    await app.close();
  });

  it('verifies Paddle webhook HMAC, enforces idempotency, issues license on payment, and auto-revokes on refund', async () => {
    const repo = new InMemoryLicenseRepository();
    const { app } = await buildApp(repo, TEST_CONFIG);

    const paidPayload = JSON.stringify({
      event_id: 'evt_paid_001',
      event_type: 'transaction.completed',
      data: {
        transaction_id: 'txn_999',
        amount_cents: 1999,
        currency_code: 'EUR',
        customer_email: 'player@krovex.gg',
        plan: 'YEARLY',
      },
    });

    // Reject bad signature
    const badSig = await app.inject({
      method: 'POST',
      url: '/v1/webhooks/paddle',
      headers: { 'content-type': 'application/json', 'paddle-signature': 'ts=1;h1=deadbeef' },
      payload: paidPayload,
    });
    expect(badSig.statusCode).toBe(401);

    // Accept valid signature
    const paidRes = await app.inject({
      method: 'POST',
      url: '/v1/webhooks/paddle',
      headers: {
        'content-type': 'application/json',
        'paddle-signature': signPaddle(paidPayload, TEST_CONFIG.paddleWebhookSecret),
      },
      payload: paidPayload,
    });
    expect(paidRes.statusCode).toBe(200);
    const generatedKey = paidRes.json().generatedKey as string;
    expect(generatedKey).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Duplicate event is idempotent
    const dupRes = await app.inject({
      method: 'POST',
      url: '/v1/webhooks/paddle',
      headers: {
        'content-type': 'application/json',
        'paddle-signature': signPaddle(paidPayload, TEST_CONFIG.paddleWebhookSecret),
      },
      payload: paidPayload,
    });
    expect(dupRes.statusCode).toBe(200);
    expect(dupRes.json().idempotent).toBe(true);

    // Refund webhook auto-revokes the issued license
    const refundPayload = JSON.stringify({
      event_id: 'evt_refund_001',
      event_type: 'transaction.refunded',
      data: { transaction_id: 'txn_999' },
    });
    const refundRes = await app.inject({
      method: 'POST',
      url: '/v1/webhooks/paddle',
      headers: {
        'content-type': 'application/json',
        'paddle-signature': signPaddle(refundPayload, TEST_CONFIG.paddleWebhookSecret),
      },
      payload: refundPayload,
    });
    expect(refundRes.statusCode).toBe(200);
    expect(refundRes.json().revoked).toBe(true);

    // Key can no longer be activated
    const act = await app.inject({
      method: 'POST',
      url: '/v1/license/activate',
      payload: { key: generatedKey, hwid: 'HWID-REFUND-TEST', appVersion: '0.1.0' },
    });
    expect(act.statusCode).toBe(403);
    expect(act.json().error).toBe('LICENSE_REVOKED');

    await app.close();
  });
});
