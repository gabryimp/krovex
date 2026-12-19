import {
  exportSPKI,
  generateKeyPair,
  importPKCS8,
  importSPKI,
  jwtVerify,
  SignJWT,
  type KeyLike,
} from 'jose';

export interface LicenseTokenClaims {
  sub: string; // licenseId
  plan: 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'LIFETIME';
  hwidHash: string;
  deviceId: string;
  expiresAt: string | null;
}

export class JwtService {
  private constructor(
    private readonly privateKey: KeyLike,
    private readonly publicKey: KeyLike,
    public readonly publicKeyPem: string
  ) {}

  static async create(options?: { privateKeyPem?: string; publicKeyPem?: string }): Promise<JwtService> {
    if (options?.privateKeyPem && options?.publicKeyPem) {
      const priv = await importPKCS8(options.privateKeyPem, 'EdDSA');
      const pub = await importSPKI(options.publicKeyPem, 'EdDSA');
      return new JwtService(priv, pub, options.publicKeyPem);
    }

    const { privateKey, publicKey } = await generateKeyPair('EdDSA', { extractable: true });
    const spki = await exportSPKI(publicKey);
    return new JwtService(privateKey, publicKey, spki);
  }

  async signAccessToken(claims: LicenseTokenClaims, ttlSeconds = 900): Promise<string> {
    return new SignJWT({
      plan: claims.plan,
      hwidHash: claims.hwidHash,
      deviceId: claims.deviceId,
      expiresAt: claims.expiresAt,
    })
      .setProtectedHeader({ alg: 'EdDSA', typ: 'JWT' })
      .setIssuer('krovex-api')
      .setAudience('krovex-desktop')
      .setSubject(claims.sub)
      .setIssuedAt()
      .setExpirationTime(`${ttlSeconds}s`)
      .sign(this.privateKey);
  }

  async verifyAccessToken(token: string): Promise<LicenseTokenClaims> {
    const { payload } = await jwtVerify(token, this.publicKey, {
      issuer: 'krovex-api',
      audience: 'krovex-desktop',
      clockTolerance: 30,
    });

    return {
      sub: String(payload.sub ?? ''),
      plan: payload['plan'] as LicenseTokenClaims['plan'],
      hwidHash: String(payload['hwidHash'] ?? ''),
      deviceId: String(payload['deviceId'] ?? ''),
      expiresAt: (payload['expiresAt'] as string | null) ?? null,
    };
  }
}
