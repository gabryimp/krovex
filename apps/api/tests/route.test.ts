import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { InMemoryLicenseRepository } from '../src/repository.js';
import { generateTotpCode } from '../src/security/totp.js';

const TEST_CONFIG = {
  pepper: 'test-pepper-route',
  paddleWebhookSecret: 'pdl_secret',
  adminSecret: 'admin-secret',
  adminTotpSecret: 'JBSWY3DPEHPK3PXP',
  enableSwagger: false,
};

describe('Krovex Route Control-Plane API', () => {
  it('lists nodes and provisions/disconnects a split-tunnel WireGuard peer for an active license', async () => {
    const repo = new InMemoryLicenseRepository();
    const { app } = await buildApp(repo, TEST_CONFIG);

    const nodesRes = await app.inject({ method: 'GET', url: '/v1/route/nodes' });
    expect(nodesRes.statusCode).toBe(200);
    const { nodes } = nodesRes.json() as { nodes: Array<{ id: string }> };
    expect(nodes.length).toBeGreaterThanOrEqual(4);

    // Issue + activate a license to obtain a real Ed25519 access token
    const totp = generateTotpCode(TEST_CONFIG.adminTotpSecret);
    const gen = await app.inject({
      method: 'POST',
      url: '/v1/admin/licenses/generate',
      headers: { 'x-admin-secret': TEST_CONFIG.adminSecret, 'x-admin-totp': totp },
      payload: { plan: 'YEARLY', quantity: 1 },
    });
    const key = gen.json().keys[0].key as string;
    const act = await app.inject({
      method: 'POST',
      url: '/v1/license/activate',
      payload: { key, hwid: 'HWID-ROUTE-TEST-1', appVersion: '0.1.0' },
    });
    const accessToken = act.json().accessToken as string;

    // Provision peer with client-side public key only
    const prov = await app.inject({
      method: 'POST',
      url: '/v1/route/provision',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: {
        nodeId: nodes[0]!.id,
        gameId: 'cs2',
        clientPublicKey: Buffer.alloc(32, 7).toString('base64'),
      },
    });
    expect(prov.statusCode).toBe(200);
    const provBody = prov.json();
    expect(provBody.tunnel.address).toMatch(/^10\.66\.1\.\d+\/32$/);
    expect(provBody.tunnel.allowedIps.length).toBeGreaterThan(0);

    // Disconnect peer
    const disc = await app.inject({
      method: 'POST',
      url: '/v1/route/disconnect',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(disc.statusCode).toBe(200);
    expect(disc.json().disconnected).toBe(true);

    await app.close();
  });
});
