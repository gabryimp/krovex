import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { GAME_ROUTES_CATALOG } from '@krovex/shared';
import type { JwtService } from '../security/jwt.js';
import type { LicenseRepository } from '../repository.js';

export interface RelayNode {
  id: string;
  region: string;
  city: string;
  endpoint: string;
  publicKey: string;
  loadPercent: number;
  capacity: number;
  activePeers: number;
  status: 'online' | 'degraded' | 'maintenance';
}

const DEFAULT_NODES: RelayNode[] = [
  {
    id: 'eu-south-mil-1',
    region: 'eu-south',
    city: 'Milan',
    endpoint: 'mil1.route.krovex.gg:51820',
    publicKey: 'KrvxMil1PubKeyPlaceholder000000000000000001=',
    loadPercent: 18,
    capacity: 250,
    activePeers: 45,
    status: 'online',
  },
  {
    id: 'eu-central-fra-1',
    region: 'eu-central',
    city: 'Frankfurt',
    endpoint: 'fra1.route.krovex.gg:51820',
    publicKey: 'KrvxFra1PubKeyPlaceholder000000000000000002=',
    loadPercent: 24,
    capacity: 250,
    activePeers: 60,
    status: 'online',
  },
  {
    id: 'eu-west-lon-1',
    region: 'eu-west',
    city: 'London',
    endpoint: 'lon1.route.krovex.gg:51820',
    publicKey: 'KrvxLon1PubKeyPlaceholder000000000000000003=',
    loadPercent: 15,
    capacity: 250,
    activePeers: 38,
    status: 'online',
  },
  {
    id: 'na-east-iad-1',
    region: 'na-east',
    city: 'Virginia',
    endpoint: 'iad1.route.krovex.gg:51820',
    publicKey: 'KrvxIad1PubKeyPlaceholder000000000000000004=',
    loadPercent: 21,
    capacity: 250,
    activePeers: 52,
    status: 'online',
  },
];

const ProvisionSchema = z.object({
  nodeId: z.string().min(3),
  gameId: z.string().min(1),
  clientPublicKey: z.string().refine((val) => {
    try {
      return Buffer.from(val, 'base64').length === 32;
    } catch {
      return false;
    }
  }, 'Invalid WireGuard Curve25519 public key'),
});

export function registerRouteControlPlane(
  app: FastifyInstance,
  jwt: JwtService,
  repo?: LicenseRepository
): void {
  const activePeersByLicense = new Map<
    string,
    { nodeId: string; assignedIp: string; clientPublicKey: string; provisionedAt: string }
  >();
  const allocatedIps = new Set<string>();

  const allocateIp = (licenseId: string): string | null => {
    const existing = activePeersByLicense.get(licenseId);
    if (existing) return existing.assignedIp;
    for (let octet = 10; octet <= 250; octet++) {
      const candidate = `10.66.1.${octet}/32`;
      if (!allocatedIps.has(candidate)) {
        allocatedIps.add(candidate);
        return candidate;
      }
    }
    return null;
  };

  app.get('/v1/route/nodes', async () => ({
    nodes: DEFAULT_NODES,
    games: GAME_ROUTES_CATALOG,
  }));

  app.post('/v1/route/provision', async (req, reply) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
      return reply.code(401).send({ error: 'AUTH_REQUIRED' });
    }

    let claims;
    try {
      claims = await jwt.verifyAccessToken(auth.slice(7));
    } catch {
      return reply.code(401).send({ error: 'INVALID_ACCESS_TOKEN' });
    }

    const parsed = ProvisionSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_REQUEST', details: parsed.error.issues });
    }

    const node = DEFAULT_NODES.find((n) => n.id === parsed.data.nodeId && n.status === 'online');
    if (!node) {
      return reply.code(404).send({ error: 'NODE_UNAVAILABLE' });
    }

    const game = (
      GAME_ROUTES_CATALOG as Array<{ id: string; name: string; allowedCidrs: string[] }>
    ).find((g) => g.id === parsed.data.gameId);
    if (!game) {
      return reply.code(404).send({ error: 'GAME_ROUTE_NOT_FOUND' });
    }

    if (repo) {
      const lic = await repo.findLicenseById(claims.sub);
      if (lic && (lic.status !== 'ACTIVE' || (lic.expiresAt && lic.expiresAt.getTime() < Date.now()))) {
        return reply.code(403).send({ error: `LICENSE_${lic.status}` });
      }
    }

    const assignedIp = allocateIp(claims.sub);
    if (!assignedIp) {
      return reply.code(503).send({ error: 'NODE_IP_POOL_EXHAUSTED' });
    }

    activePeersByLicense.set(claims.sub, {
      nodeId: node.id,
      assignedIp,
      clientPublicKey: parsed.data.clientPublicKey,
      provisionedAt: new Date().toISOString(),
    });

    return {
      ok: true,
      node: {
        id: node.id,
        city: node.city,
        region: node.region,
        endpoint: node.endpoint,
        publicKey: node.publicKey,
      },
      tunnel: {
        address: assignedIp,
        dns: '1.1.1.1',
        persistentKeepalive: 25,
        allowedIps: game.allowedCidrs,
      },
    };
  });

  app.post('/v1/route/disconnect', async (req, reply) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
      return reply.code(401).send({ error: 'AUTH_REQUIRED' });
    }

    try {
      const claims = await jwt.verifyAccessToken(auth.slice(7));
      const existing = activePeersByLicense.get(claims.sub);
      if (existing) allocatedIps.delete(existing.assignedIp);
      const existed = activePeersByLicense.delete(claims.sub);
      return { ok: true, disconnected: existed };
    } catch {
      return reply.code(401).send({ error: 'INVALID_ACCESS_TOKEN' });
    }
  });
}
