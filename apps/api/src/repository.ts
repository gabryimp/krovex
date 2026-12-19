import { randomBytes } from 'crypto';
import type { PrismaClient } from '@prisma/client';

export type PlanType = 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'LIFETIME';
export type StatusType = 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'SUSPENDED';

export interface LicenseRecord {
  id: string;
  keyHash: string;
  keyMasked: string;
  plan: PlanType;
  status: StatusType;
  expiresAt: Date | null;
  maxDevices: number;
  lastHwidResetAt: Date | null;
  redeemedAt?: Date | null;
  userId: string | null;
  orderId: string | null;
  createdAt: Date;
}

export interface UserRecord {
  id: string;
  email: string;
  username: string;
  passwordHash: string | null;
  discordId: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface UserSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  ipHash: string;
  userAgent: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface VerificationTokenRecord {
  id: string;
  userId: string;
  type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
  codeHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface DesktopAuthCodeRecord {
  id: string;
  userId: string;
  codeHash: string;
  codeChallenge: string | null;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface CouponRecord {
  code: string;
  percentOff: number;
  maxUses: number;
  usesCount: number;
  creatorName: string;
  active: boolean;
  createdAt: string;
}

export interface InAppBannerRecord {
  enabled: boolean;
  level: 'info' | 'warning' | 'accent';
  title: string;
  message: string;
  latestVersion: string;
  changelog: string;
  updatedAt: string;
}

export interface HwidBlacklistRecord {
  hwid: string;
  reason: string;
  createdAt: string;
}

export interface SupportTicketReplyRecord {
  id: string;
  sender: 'customer' | 'staff';
  author: string;
  message: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  userId: string;
  userEmail: string;
  username: string;
  category: 'fivem' | 'install' | 'license' | 'performance' | 'billing';
  subject: string;
  status: 'OPEN' | 'ANSWERED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
  replies: SupportTicketReplyRecord[];
}

export interface OrderRecord {
  id: string;
  provider: string;
  providerOrderId: string;
  amountCents: number;
  currency: string;
  status: string;
  userId: string | null;
  userEmail: string | null;
  createdAt: string;
}

export interface DeviceRecord {
  id: string;
  licenseId: string;
  hwidHash: string;
  label: string;
  firstSeen: Date;
  lastSeen: Date;
  lastIpHash: string;
}

export interface RefreshTokenRecord {
  id: string;
  tokenHash: string;
  licenseId: string;
  deviceId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedById: string | null;
}

export interface AuditRecord {
  id: string;
  actor: string;
  action: string;
  target: string;
  metaJson: string;
  ipHash: string;
  createdAt: Date;
}

export interface AppVersionRecord {
  version: string;
  channel: string;
  notes: string;
  minRequiredVersion: string;
  downloadUrl: string;
  sha256: string;
}

export interface LicenseRepository {
  findLicenseByKeyHash(keyHash: string): Promise<LicenseRecord | null>;
  findLicenseById(id: string): Promise<LicenseRecord | null>;
  findLicenseByOrderProviderId(providerOrderId: string): Promise<LicenseRecord | null>;
  createLicense(input: Omit<LicenseRecord, 'id' | 'createdAt'>): Promise<LicenseRecord>;
  updateLicense(id: string, patch: Partial<LicenseRecord>): Promise<LicenseRecord | null>;
  searchLicenses(query: string): Promise<LicenseRecord[]>;
  listLicensesByUserId(userId: string): Promise<LicenseRecord[]>;

  listDevicesForLicense(licenseId: string): Promise<DeviceRecord[]>;
  upsertDevice(input: {
    licenseId: string;
    hwidHash: string;
    label: string;
    ipHash: string;
  }): Promise<DeviceRecord>;
  removeDevice(licenseId: string, hwidHash: string): Promise<boolean>;
  removeAllDevices(licenseId: string): Promise<number>;

  createRefreshToken(input: {
    tokenHash: string;
    licenseId: string;
    deviceId: string;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revokeRefreshToken(id: string, replacedById?: string): Promise<void>;
  revokeAllRefreshTokensForLicense(licenseId: string): Promise<void>;

  recordWebhookEventIfNew(provider: string, eventId: string, eventType: string): Promise<boolean>;
  upsertOrder(input: {
    provider: string;
    providerOrderId: string;
    amountCents: number;
    currency: string;
    status: string;
    email?: string;
  }): Promise<{ orderId: string; userId: string | null }>;

  addAudit(input: Omit<AuditRecord, 'id' | 'createdAt'>): Promise<void>;
  listAudit(limit?: number): Promise<AuditRecord[]>;
  getStats(): Promise<{
    totalLicenses: number;
    activeLicenses: number;
    revokedLicenses: number;
    totalDevices: number;
    totalOrders: number;
    revenueCents: number;
  }>;
  getLatestVersion(channel: string): Promise<AppVersionRecord>;
  listOrders(limit?: number): Promise<OrderRecord[]>;

  // Users & Web/Desktop Auth
  findUserById(id: string): Promise<UserRecord | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserByDiscordId(discordId: string): Promise<UserRecord | null>;
  createUser(input: {
    email: string;
    username: string;
    passwordHash: string | null;
    discordId: string | null;
    emailVerifiedAt: Date | null;
    lastLoginAt: Date | null;
  }): Promise<UserRecord>;
  updateUser(
    id: string,
    patch: {
      username?: string;
      passwordHash?: string | null;
      discordId?: string | null;
      emailVerifiedAt?: Date | null;
      lastLoginAt?: Date | null;
    }
  ): Promise<UserRecord | null>;

  createUserSession(input: {
    userId: string;
    tokenHash: string;
    ipHash: string;
    userAgent?: string | null;
    expiresAt: Date;
  }): Promise<UserSessionRecord>;
  findUserSessionByTokenHash(tokenHash: string): Promise<UserSessionRecord | null>;
  revokeUserSessionByTokenHash(tokenHash: string): Promise<void>;
  revokeAllUserSessions(userId: string): Promise<void>;

  createVerificationToken(input: {
    userId: string;
    type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
    codeHash: string;
    expiresAt: Date;
  }): Promise<VerificationTokenRecord>;
  findValidVerificationToken(input: {
    userId: string;
    type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
    codeHash: string;
  }): Promise<VerificationTokenRecord | null>;
  markVerificationTokenUsed(id: string): Promise<void>;

  createDesktopAuthCode(input: {
    userId: string;
    codeHash: string;
    codeChallenge: string | null;
    expiresAt: Date;
  }): Promise<DesktopAuthCodeRecord>;
  findDesktopAuthCodeByHash(codeHash: string): Promise<DesktopAuthCodeRecord | null>;
  markDesktopAuthCodeUsed(id: string): Promise<void>;

  // Coupons, Banner, HWID Blacklist
  listCoupons(): Promise<CouponRecord[]>;
  getCouponByCode(code: string): Promise<CouponRecord | null>;
  upsertCoupon(input: {
    code: string;
    percentOff: number;
    maxUses: number;
    creatorName: string;
    active?: boolean;
  }): Promise<CouponRecord>;
  deleteCoupon(code: string): Promise<void>;

  getInAppBanner(): Promise<InAppBannerRecord>;
  saveInAppBanner(input: Omit<InAppBannerRecord, 'updatedAt'>): Promise<InAppBannerRecord>;

  listHwidBlacklist(): Promise<HwidBlacklistRecord[]>;
  isHwidBlacklisted(hwidHash: string): Promise<boolean>;
  addHwidBlacklist(hwidHash: string, reason: string): Promise<HwidBlacklistRecord>;
  removeHwidBlacklist(hwidHash: string): Promise<void>;

  // Support Tickets
  listSupportTickets(): Promise<SupportTicketRecord[]>;
  listSupportTicketsByUser(userId: string): Promise<SupportTicketRecord[]>;
  findSupportTicketById(id: string): Promise<SupportTicketRecord | null>;
  createSupportTicket(input: {
    id: string;
    userId: string;
    userEmail: string;
    username: string;
    category: SupportTicketRecord['category'];
    subject: string;
    initialMessage: string;
  }): Promise<SupportTicketRecord>;
  addSupportTicketReply(input: {
    ticketId: string;
    sender: 'customer' | 'staff';
    author: string;
    message: string;
    status: SupportTicketRecord['status'];
  }): Promise<SupportTicketRecord | null>;

  // Discord Links
  findDiscordLinkByDiscordId(discordId: string): Promise<{ discordId: string; licenseId: string } | null>;
  findDiscordLinkByLicenseId(licenseId: string): Promise<{ discordId: string; licenseId: string } | null>;
  upsertDiscordLink(discordId: string, licenseId: string): Promise<void>;
}

const cuid = () => randomBytes(10).toString('hex');

export class InMemoryLicenseRepository implements LicenseRepository {
  private licenses = new Map<string, LicenseRecord>();
  private devices = new Map<string, DeviceRecord>();
  private refreshTokens = new Map<string, RefreshTokenRecord>();
  private webhooks = new Set<string>();
  private orders = new Map<
    string,
    {
      id: string;
      provider: string;
      providerOrderId: string;
      amountCents: number;
      currency: string;
      status: string;
      userId: string | null;
      userEmail: string | null;
      createdAt: string;
    }
  >();
  private usersById = new Map<string, UserRecord>();
  private usersByEmail = new Map<string, UserRecord>();
  private usersByDiscord = new Map<string, UserRecord>();
  private userSessions = new Map<string, UserSessionRecord>();
  private verificationTokens: VerificationTokenRecord[] = [];
  private desktopAuthCodes = new Map<string, DesktopAuthCodeRecord>();
  private coupons = new Map<string, CouponRecord>([
    [
      'BETA20',
      {
        code: 'BETA20',
        percentOff: 20,
        maxUses: 200,
        usesCount: 0,
        creatorName: 'Krovex Launch',
        active: true,
        createdAt: new Date().toISOString(),
      },
    ],
  ]);
  private inAppBanner: InAppBannerRecord = {
    enabled: false,
    level: 'accent',
    title: 'Krovex v0.2.0 Beta',
    message: 'New AI Auto-Config Engine, 92 reversible tweaks & FiveM PC-Check Guard live.',
    latestVersion: '0.2.0',
    changelog:
      '- AI Auto-Config Engine\n- 92 Reversible Tweaks\n- Ghost Devices Cleaner\n- Smart Game Boost Launcher',
    updatedAt: new Date().toISOString(),
  };
  private hwidBlacklist = new Map<string, HwidBlacklistRecord>();
  private supportTickets: SupportTicketRecord[] = [];
  private discordToLicense = new Map<string, string>();
  private licenseToDiscord = new Map<string, string>();
  private audits: AuditRecord[] = [];
  private latestVersion: AppVersionRecord = {
    version: '0.1.0',
    channel: 'stable',
    notes: 'Initial Krovex release',
    minRequiredVersion: '0.1.0',
    downloadUrl: 'https://downloads.krovex.gg/Krovex-Setup-0.1.0.exe',
    sha256: '0000000000000000000000000000000000000000000000000000000000000000',
  };

  async findLicenseByKeyHash(keyHash: string): Promise<LicenseRecord | null> {
    for (const lic of this.licenses.values()) {
      if (lic.keyHash === keyHash) return { ...lic };
    }
    return null;
  }

  async findLicenseById(id: string): Promise<LicenseRecord | null> {
    const lic = this.licenses.get(id);
    return lic ? { ...lic } : null;
  }

  async findLicenseByOrderProviderId(providerOrderId: string): Promise<LicenseRecord | null> {
    const order = this.orders.get(providerOrderId);
    if (!order) return null;
    for (const lic of this.licenses.values()) {
      if (lic.orderId === order.id) return { ...lic };
    }
    return null;
  }

  async createLicense(input: Omit<LicenseRecord, 'id' | 'createdAt'>): Promise<LicenseRecord> {
    const record: LicenseRecord = { ...input, id: cuid(), createdAt: new Date() };
    this.licenses.set(record.id, record);
    return { ...record };
  }

  async updateLicense(id: string, patch: Partial<LicenseRecord>): Promise<LicenseRecord | null> {
    const existing = this.licenses.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    this.licenses.set(id, updated);
    return { ...updated };
  }

  async searchLicenses(query: string): Promise<LicenseRecord[]> {
    const q = query.trim().toLowerCase();
    const list = Array.from(this.licenses.values());
    if (!q) return list.slice(0, 50);
    return list.filter(
      (l) => l.id.toLowerCase().includes(q) || l.keyMasked.toLowerCase().includes(q)
    );
  }

  async listLicensesByUserId(userId: string): Promise<LicenseRecord[]> {
    return Array.from(this.licenses.values())
      .filter((l) => l.userId === userId)
      .map((l) => ({ ...l }));
  }

  async listDevicesForLicense(licenseId: string): Promise<DeviceRecord[]> {
    return Array.from(this.devices.values()).filter((d) => d.licenseId === licenseId);
  }

  async upsertDevice(input: {
    licenseId: string;
    hwidHash: string;
    label: string;
    ipHash: string;
  }): Promise<DeviceRecord> {
    for (const d of this.devices.values()) {
      if (d.licenseId === input.licenseId && d.hwidHash === input.hwidHash) {
        d.lastSeen = new Date();
        d.lastIpHash = input.ipHash;
        d.label = input.label || d.label;
        return { ...d };
      }
    }
    const now = new Date();
    const rec: DeviceRecord = {
      id: cuid(),
      licenseId: input.licenseId,
      hwidHash: input.hwidHash,
      label: input.label,
      firstSeen: now,
      lastSeen: now,
      lastIpHash: input.ipHash,
    };
    this.devices.set(rec.id, rec);
    return { ...rec };
  }

  async removeDevice(licenseId: string, hwidHash: string): Promise<boolean> {
    for (const [id, d] of this.devices.entries()) {
      if (d.licenseId === licenseId && d.hwidHash === hwidHash) {
        this.devices.delete(id);
        return true;
      }
    }
    return false;
  }

  async removeAllDevices(licenseId: string): Promise<number> {
    let count = 0;
    for (const [id, d] of this.devices.entries()) {
      if (d.licenseId === licenseId) {
        this.devices.delete(id);
        count++;
      }
    }
    return count;
  }

  async createRefreshToken(input: {
    tokenHash: string;
    licenseId: string;
    deviceId: string;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord> {
    const rec: RefreshTokenRecord = {
      id: cuid(),
      tokenHash: input.tokenHash,
      licenseId: input.licenseId,
      deviceId: input.deviceId,
      expiresAt: input.expiresAt,
      revokedAt: null,
      replacedById: null,
    };
    this.refreshTokens.set(rec.id, rec);
    return { ...rec };
  }

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    for (const rt of this.refreshTokens.values()) {
      if (rt.tokenHash === tokenHash) return { ...rt };
    }
    return null;
  }

  async revokeRefreshToken(id: string, replacedById?: string): Promise<void> {
    const rt = this.refreshTokens.get(id);
    if (rt) {
      rt.revokedAt = new Date();
      rt.replacedById = replacedById ?? null;
    }
  }

  async revokeAllRefreshTokensForLicense(licenseId: string): Promise<void> {
    const now = new Date();
    for (const rt of this.refreshTokens.values()) {
      if (rt.licenseId === licenseId && !rt.revokedAt) {
        rt.revokedAt = now;
      }
    }
  }

  async recordWebhookEventIfNew(provider: string, eventId: string): Promise<boolean> {
    const k = `${provider}:${eventId}`;
    if (this.webhooks.has(k)) return false;
    this.webhooks.add(k);
    return true;
  }

  async upsertOrder(input: {
    provider: string;
    providerOrderId: string;
    amountCents: number;
    currency: string;
    status: string;
    email?: string;
  }): Promise<{ orderId: string; userId: string | null }> {
    let userId: string | null = null;
    const lowerEmail = input.email ? input.email.toLowerCase() : null;
    if (lowerEmail) {
      let user = this.usersByEmail.get(lowerEmail);
      if (!user) {
        user = {
          id: `usr_${cuid()}`,
          email: lowerEmail,
          username: lowerEmail.split('@')[0] || 'krovex_user',
          passwordHash: null,
          discordId: null,
          emailVerifiedAt: null,
          createdAt: new Date().toISOString(),
          lastLoginAt: null,
        };
        this.usersById.set(user.id, user);
        this.usersByEmail.set(lowerEmail, user);
      }
      userId = user.id;
    }

    const existing = this.orders.get(input.providerOrderId);
    if (existing) {
      existing.status = input.status;
      return { orderId: existing.id, userId: existing.userId ?? userId };
    }

    const order = {
      id: cuid(),
      provider: input.provider,
      providerOrderId: input.providerOrderId,
      amountCents: input.amountCents,
      currency: input.currency,
      status: input.status,
      userId,
      userEmail: lowerEmail,
      createdAt: new Date().toISOString(),
    };
    this.orders.set(input.providerOrderId, order);
    return { orderId: order.id, userId };
  }

  async addAudit(input: Omit<AuditRecord, 'id' | 'createdAt'>): Promise<void> {
    this.audits.unshift({ ...input, id: cuid(), createdAt: new Date() });
  }

  async listAudit(limit = 100): Promise<AuditRecord[]> {
    return this.audits.slice(0, limit);
  }

  async getStats() {
    const lics = Array.from(this.licenses.values());
    const orders = Array.from(this.orders.values());
    return {
      totalLicenses: lics.length,
      activeLicenses: lics.filter((l) => l.status === 'ACTIVE').length,
      revokedLicenses: lics.filter((l) => l.status === 'REVOKED').length,
      totalDevices: this.devices.size,
      totalOrders: orders.length,
      revenueCents: orders
        .filter((o) => o.status === 'paid')
        .reduce((sum, o) => sum + o.amountCents, 0),
    };
  }

  async getLatestVersion(channel: string): Promise<AppVersionRecord> {
    return { ...this.latestVersion, channel };
  }

  async listOrders(limit = 100): Promise<OrderRecord[]> {
    return Array.from(this.orders.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const u = this.usersById.get(id);
    return u ? { ...u } : null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const u = this.usersByEmail.get(email.trim().toLowerCase());
    return u ? { ...u } : null;
  }

  async findUserByDiscordId(discordId: string): Promise<UserRecord | null> {
    const u = this.usersByDiscord.get(discordId);
    return u ? { ...u } : null;
  }

  async createUser(input: {
    email: string;
    username: string;
    passwordHash: string | null;
    discordId: string | null;
    emailVerifiedAt: Date | null;
    lastLoginAt: Date | null;
  }): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    const user: UserRecord = {
      id: `usr_${cuid()}`,
      email,
      username: input.username,
      passwordHash: input.passwordHash,
      discordId: input.discordId,
      emailVerifiedAt: input.emailVerifiedAt ? input.emailVerifiedAt.toISOString() : null,
      createdAt: new Date().toISOString(),
      lastLoginAt: input.lastLoginAt ? input.lastLoginAt.toISOString() : null,
    };
    this.usersById.set(user.id, user);
    this.usersByEmail.set(email, user);
    if (user.discordId) this.usersByDiscord.set(user.discordId, user);
    return { ...user };
  }

  async updateUser(
    id: string,
    patch: {
      username?: string;
      passwordHash?: string | null;
      discordId?: string | null;
      emailVerifiedAt?: Date | null;
      lastLoginAt?: Date | null;
    }
  ): Promise<UserRecord | null> {
    const existing = this.usersById.get(id);
    if (!existing) return null;
    if (patch.username !== undefined) existing.username = patch.username;
    if (patch.passwordHash !== undefined) existing.passwordHash = patch.passwordHash;
    if (patch.discordId !== undefined) {
      if (existing.discordId) this.usersByDiscord.delete(existing.discordId);
      existing.discordId = patch.discordId;
      if (existing.discordId) this.usersByDiscord.set(existing.discordId, existing);
    }
    if (patch.emailVerifiedAt !== undefined) {
      existing.emailVerifiedAt = patch.emailVerifiedAt ? patch.emailVerifiedAt.toISOString() : null;
    }
    if (patch.lastLoginAt !== undefined) {
      existing.lastLoginAt = patch.lastLoginAt ? patch.lastLoginAt.toISOString() : null;
    }
    return { ...existing };
  }

  async createUserSession(input: {
    userId: string;
    tokenHash: string;
    ipHash: string;
    userAgent?: string | null;
    expiresAt: Date;
  }): Promise<UserSessionRecord> {
    const rec: UserSessionRecord = {
      id: cuid(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      ipHash: input.ipHash,
      userAgent: input.userAgent ?? null,
      expiresAt: input.expiresAt,
      revokedAt: null,
    };
    this.userSessions.set(rec.tokenHash, rec);
    return { ...rec };
  }

  async findUserSessionByTokenHash(tokenHash: string): Promise<UserSessionRecord | null> {
    const rec = this.userSessions.get(tokenHash);
    return rec ? { ...rec } : null;
  }

  async revokeUserSessionByTokenHash(tokenHash: string): Promise<void> {
    const rec = this.userSessions.get(tokenHash);
    if (rec) rec.revokedAt = new Date();
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    const now = new Date();
    for (const sess of this.userSessions.values()) {
      if (sess.userId === userId && !sess.revokedAt) sess.revokedAt = now;
    }
  }

  async createVerificationToken(input: {
    userId: string;
    type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
    codeHash: string;
    expiresAt: Date;
  }): Promise<VerificationTokenRecord> {
    const rec: VerificationTokenRecord = {
      id: cuid(),
      userId: input.userId,
      type: input.type,
      codeHash: input.codeHash,
      expiresAt: input.expiresAt,
      usedAt: null,
    };
    this.verificationTokens.unshift(rec);
    if (this.verificationTokens.length > 1000) this.verificationTokens.length = 1000;
    return { ...rec };
  }

  async findValidVerificationToken(input: {
    userId: string;
    type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
    codeHash: string;
  }): Promise<VerificationTokenRecord | null> {
    const now = Date.now();
    const match = this.verificationTokens.find(
      (c) =>
        c.userId === input.userId &&
        c.type === input.type &&
        !c.usedAt &&
        c.expiresAt.getTime() > now &&
        c.codeHash === input.codeHash
    );
    return match ? { ...match } : null;
  }

  async markVerificationTokenUsed(id: string): Promise<void> {
    const match = this.verificationTokens.find((c) => c.id === id);
    if (match) match.usedAt = new Date();
  }

  async createDesktopAuthCode(input: {
    userId: string;
    codeHash: string;
    codeChallenge: string | null;
    expiresAt: Date;
  }): Promise<DesktopAuthCodeRecord> {
    const rec: DesktopAuthCodeRecord = {
      id: cuid(),
      userId: input.userId,
      codeHash: input.codeHash,
      codeChallenge: input.codeChallenge,
      expiresAt: input.expiresAt,
      usedAt: null,
    };
    this.desktopAuthCodes.set(rec.codeHash, rec);
    return { ...rec };
  }

  async findDesktopAuthCodeByHash(codeHash: string): Promise<DesktopAuthCodeRecord | null> {
    const rec = this.desktopAuthCodes.get(codeHash);
    return rec ? { ...rec } : null;
  }

  async markDesktopAuthCodeUsed(id: string): Promise<void> {
    for (const rec of this.desktopAuthCodes.values()) {
      if (rec.id === id) {
        rec.usedAt = new Date();
        break;
      }
    }
  }

  async listCoupons(): Promise<CouponRecord[]> {
    return Array.from(this.coupons.values());
  }

  async getCouponByCode(code: string): Promise<CouponRecord | null> {
    const c = this.coupons.get(code.trim().toUpperCase());
    return c ? { ...c } : null;
  }

  async upsertCoupon(input: {
    code: string;
    percentOff: number;
    maxUses: number;
    creatorName: string;
    active?: boolean;
  }): Promise<CouponRecord> {
    const code = input.code.trim().toUpperCase();
    const existing = this.coupons.get(code);
    const rec: CouponRecord = {
      code,
      percentOff: input.percentOff,
      maxUses: input.maxUses,
      usesCount: existing?.usesCount ?? 0,
      creatorName: input.creatorName || 'Direct',
      active: input.active ?? true,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    this.coupons.set(code, rec);
    return { ...rec };
  }

  async deleteCoupon(code: string): Promise<void> {
    this.coupons.delete(code.trim().toUpperCase());
  }

  async getInAppBanner(): Promise<InAppBannerRecord> {
    return { ...this.inAppBanner };
  }

  async saveInAppBanner(input: Omit<InAppBannerRecord, 'updatedAt'>): Promise<InAppBannerRecord> {
    this.inAppBanner = { ...input, updatedAt: new Date().toISOString() };
    return { ...this.inAppBanner };
  }

  async listHwidBlacklist(): Promise<HwidBlacklistRecord[]> {
    return Array.from(this.hwidBlacklist.values());
  }

  async isHwidBlacklisted(hwidHash: string): Promise<boolean> {
    return this.hwidBlacklist.has(hwidHash);
  }

  async addHwidBlacklist(hwidHash: string, reason: string): Promise<HwidBlacklistRecord> {
    const entry: HwidBlacklistRecord = {
      hwid: hwidHash,
      reason,
      createdAt: new Date().toISOString(),
    };
    this.hwidBlacklist.set(hwidHash, entry);
    return { ...entry };
  }

  async removeHwidBlacklist(hwidHash: string): Promise<void> {
    this.hwidBlacklist.delete(hwidHash);
  }

  async listSupportTickets(): Promise<SupportTicketRecord[]> {
    return this.supportTickets.map((t) => ({ ...t, replies: [...t.replies] }));
  }

  async listSupportTicketsByUser(userId: string): Promise<SupportTicketRecord[]> {
    return this.supportTickets
      .filter((t) => t.userId === userId)
      .map((t) => ({ ...t, replies: [...t.replies] }));
  }

  async findSupportTicketById(id: string): Promise<SupportTicketRecord | null> {
    const t = this.supportTickets.find((x) => x.id === id);
    return t ? { ...t, replies: [...t.replies] } : null;
  }

  async createSupportTicket(input: {
    id: string;
    userId: string;
    userEmail: string;
    username: string;
    category: SupportTicketRecord['category'];
    subject: string;
    initialMessage: string;
  }): Promise<SupportTicketRecord> {
    const now = new Date().toISOString();
    const ticket: SupportTicketRecord = {
      id: input.id,
      userId: input.userId,
      userEmail: input.userEmail,
      username: input.username,
      category: input.category,
      subject: input.subject,
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
      replies: [
        {
          id: cuid(),
          sender: 'customer',
          author: input.username,
          message: input.initialMessage,
          createdAt: now,
        },
      ],
    };
    this.supportTickets.unshift(ticket);
    return { ...ticket, replies: [...ticket.replies] };
  }

  async addSupportTicketReply(input: {
    ticketId: string;
    sender: 'customer' | 'staff';
    author: string;
    message: string;
    status: SupportTicketRecord['status'];
  }): Promise<SupportTicketRecord | null> {
    const ticket = this.supportTickets.find((t) => t.id === input.ticketId);
    if (!ticket) return null;
    const now = new Date().toISOString();
    ticket.replies.push({
      id: cuid(),
      sender: input.sender,
      author: input.author,
      message: input.message,
      createdAt: now,
    });
    ticket.status = input.status;
    ticket.updatedAt = now;
    return { ...ticket, replies: [...ticket.replies] };
  }

  async findDiscordLinkByDiscordId(discordId: string) {
    const licenseId = this.discordToLicense.get(discordId);
    return licenseId ? { discordId, licenseId } : null;
  }

  async findDiscordLinkByLicenseId(licenseId: string) {
    const discordId = this.licenseToDiscord.get(licenseId);
    return discordId ? { discordId, licenseId } : null;
  }

  async upsertDiscordLink(discordId: string, licenseId: string): Promise<void> {
    this.discordToLicense.set(discordId, licenseId);
    this.licenseToDiscord.set(licenseId, discordId);
  }
}

export class PrismaLicenseRepository implements LicenseRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findLicenseByKeyHash(keyHash: string) {
    return this.prisma.license.findUnique({ where: { keyHash } });
  }

  findLicenseById(id: string) {
    return this.prisma.license.findUnique({ where: { id } });
  }

  async findLicenseByOrderProviderId(providerOrderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { providerOrderId },
      include: { licenses: true },
    });
    return order?.licenses[0] ?? null;
  }

  createLicense(input: Omit<LicenseRecord, 'id' | 'createdAt'>) {
    return this.prisma.license.create({ data: input });
  }

  async updateLicense(id: string, patch: Partial<LicenseRecord>) {
    try {
      return await this.prisma.license.update({ where: { id }, data: patch });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2025') return null;
      throw err;
    }
  }

  searchLicenses(query: string) {
    const q = query.trim();
    if (!q) {
      return this.prisma.license.findMany({ take: 50, orderBy: { createdAt: 'desc' } });
    }
    return this.prisma.license.findMany({
      where: {
        OR: [
          { keyMasked: { contains: q, mode: 'insensitive' } },
          { user: { email: { contains: q, mode: 'insensitive' } } },
          { devices: { some: { hwidHash: { contains: q, mode: 'insensitive' } } } },
        ],
      },
      take: 50,
    });
  }

  listLicensesByUserId(userId: string) {
    return this.prisma.license.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  listDevicesForLicense(licenseId: string) {
    return this.prisma.device.findMany({ where: { licenseId } });
  }

  upsertDevice(input: { licenseId: string; hwidHash: string; label: string; ipHash: string }) {
    return this.prisma.device.upsert({
      where: {
        licenseId_hwidHash: { licenseId: input.licenseId, hwidHash: input.hwidHash },
      },
      update: { lastSeen: new Date(), lastIpHash: input.ipHash, label: input.label },
      create: {
        licenseId: input.licenseId,
        hwidHash: input.hwidHash,
        label: input.label,
        lastIpHash: input.ipHash,
      },
    });
  }

  async removeDevice(licenseId: string, hwidHash: string) {
    const res = await this.prisma.device.deleteMany({ where: { licenseId, hwidHash } });
    return res.count > 0;
  }

  async removeAllDevices(licenseId: string) {
    const res = await this.prisma.device.deleteMany({ where: { licenseId } });
    return res.count;
  }

  createRefreshToken(input: {
    tokenHash: string;
    licenseId: string;
    deviceId: string;
    expiresAt: Date;
  }) {
    return this.prisma.refreshToken.create({ data: input });
  }

  findRefreshTokenByHash(tokenHash: string) {
    return this.prisma.refreshToken.findUnique({ where: { tokenHash } });
  }

  async revokeRefreshToken(id: string, replacedById?: string) {
    await this.prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date(), replacedById: replacedById ?? null },
    });
  }

  async revokeAllRefreshTokensForLicense(licenseId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { licenseId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async recordWebhookEventIfNew(provider: string, eventId: string, eventType: string) {
    try {
      await this.prisma.webhookEvent.create({ data: { provider, eventId, eventType } });
      return true;
    } catch {
      return false;
    }
  }

  async upsertOrder(input: {
    provider: string;
    providerOrderId: string;
    amountCents: number;
    currency: string;
    status: string;
    email?: string;
  }) {
    let userId: string | null = null;
    if (input.email) {
      const user = await this.prisma.user.upsert({
        where: { email: input.email.toLowerCase() },
        update: {},
        create: { email: input.email.toLowerCase() },
      });
      userId = user.id;
    }

    const order = await this.prisma.order.upsert({
      where: { providerOrderId: input.providerOrderId },
      update: { status: input.status },
      create: {
        provider: input.provider,
        providerOrderId: input.providerOrderId,
        amountCents: input.amountCents,
        currency: input.currency,
        status: input.status,
        userId,
      },
    });
    return { orderId: order.id, userId: order.userId };
  }

  async addAudit(input: Omit<AuditRecord, 'id' | 'createdAt'>) {
    await this.prisma.auditLog.create({ data: input });
  }

  listAudit(limit = 100) {
    return this.prisma.auditLog.findMany({ take: limit, orderBy: { createdAt: 'desc' } });
  }

  async getStats() {
    const [totalLicenses, activeLicenses, revokedLicenses, totalDevices, totalOrders, revenue] =
      await Promise.all([
        this.prisma.license.count(),
        this.prisma.license.count({ where: { status: 'ACTIVE' } }),
        this.prisma.license.count({ where: { status: 'REVOKED' } }),
        this.prisma.device.count(),
        this.prisma.order.count(),
        this.prisma.order.aggregate({ where: { status: 'paid' }, _sum: { amountCents: true } }),
      ]);
    return {
      totalLicenses,
      activeLicenses,
      revokedLicenses,
      totalDevices,
      totalOrders,
      revenueCents: revenue._sum.amountCents ?? 0,
    };
  }

  async getLatestVersion(channel: string): Promise<AppVersionRecord> {
    const latest = await this.prisma.appVersion.findFirst({
      where: { channel },
      orderBy: { createdAt: 'desc' },
    });
    return (
      latest ?? {
        version: '0.1.0',
        channel,
        notes: 'Initial Krovex release',
        minRequiredVersion: '0.1.0',
        downloadUrl: 'https://downloads.krovex.gg/Krovex-Setup-0.1.0.exe',
        sha256: '0000000000000000000000000000000000000000000000000000000000000000',
      }
    );
  }

  async listOrders(limit = 100): Promise<OrderRecord[]> {
    const rows = await this.prisma.order.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { email: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      provider: r.provider,
      providerOrderId: r.providerOrderId,
      amountCents: r.amountCents,
      currency: r.currency,
      status: r.status,
      userId: r.userId,
      userEmail: r.user?.email ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  private mapUser(u: {
    id: string;
    email: string;
    username: string | null;
    passwordHash: string | null;
    discordId: string | null;
    emailVerifiedAt: Date | null;
    createdAt: Date;
    lastLoginAt: Date | null;
  }): UserRecord {
    return {
      id: u.id,
      email: u.email,
      username: u.username ?? u.email.split('@')[0] ?? 'user',
      passwordHash: u.passwordHash,
      discordId: u.discordId,
      emailVerifiedAt: u.emailVerifiedAt ? u.emailVerifiedAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    };
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const u = await this.prisma.user.findUnique({ where: { id } });
    return u ? this.mapUser(u) : null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const u = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    return u ? this.mapUser(u) : null;
  }

  async findUserByDiscordId(discordId: string): Promise<UserRecord | null> {
    const u = await this.prisma.user.findUnique({ where: { discordId } });
    return u ? this.mapUser(u) : null;
  }

  async createUser(input: {
    email: string;
    username: string;
    passwordHash: string | null;
    discordId: string | null;
    emailVerifiedAt: Date | null;
    lastLoginAt: Date | null;
  }): Promise<UserRecord> {
    const u = await this.prisma.user.create({
      data: {
        email: input.email.trim().toLowerCase(),
        username: input.username,
        passwordHash: input.passwordHash,
        discordId: input.discordId,
        emailVerifiedAt: input.emailVerifiedAt,
        lastLoginAt: input.lastLoginAt,
      },
    });
    return this.mapUser(u);
  }

  async updateUser(
    id: string,
    patch: {
      username?: string;
      passwordHash?: string | null;
      discordId?: string | null;
      emailVerifiedAt?: Date | null;
      lastLoginAt?: Date | null;
    }
  ): Promise<UserRecord | null> {
    try {
      const u = await this.prisma.user.update({ where: { id }, data: patch });
      return this.mapUser(u);
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2025') return null;
      throw err;
    }
  }

  async createUserSession(input: {
    userId: string;
    tokenHash: string;
    ipHash: string;
    userAgent?: string | null;
    expiresAt: Date;
  }): Promise<UserSessionRecord> {
    return this.prisma.userSession.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        ipHash: input.ipHash,
        userAgent: input.userAgent ?? null,
        expiresAt: input.expiresAt,
      },
    });
  }

  findUserSessionByTokenHash(tokenHash: string): Promise<UserSessionRecord | null> {
    return this.prisma.userSession.findUnique({ where: { tokenHash } });
  }

  async revokeUserSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async createVerificationToken(input: {
    userId: string;
    type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
    codeHash: string;
    expiresAt: Date;
  }): Promise<VerificationTokenRecord> {
    const rec = await this.prisma.verificationToken.create({ data: input });
    return {
      ...rec,
      type: rec.type as 'EMAIL_VERIFY' | 'PASSWORD_RESET',
    };
  }

  async findValidVerificationToken(input: {
    userId: string;
    type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
    codeHash: string;
  }): Promise<VerificationTokenRecord | null> {
    const rec = await this.prisma.verificationToken.findFirst({
      where: {
        userId: input.userId,
        type: input.type,
        codeHash: input.codeHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rec ? { ...rec, type: rec.type as 'EMAIL_VERIFY' | 'PASSWORD_RESET' } : null;
  }

  async markVerificationTokenUsed(id: string): Promise<void> {
    await this.prisma.verificationToken.update({
      where: { id },
      data: { usedAt: new Date() },
    });
  }

  createDesktopAuthCode(input: {
    userId: string;
    codeHash: string;
    codeChallenge: string | null;
    expiresAt: Date;
  }): Promise<DesktopAuthCodeRecord> {
    return this.prisma.desktopAuthCode.create({ data: input });
  }

  findDesktopAuthCodeByHash(codeHash: string): Promise<DesktopAuthCodeRecord | null> {
    return this.prisma.desktopAuthCode.findUnique({ where: { codeHash } });
  }

  async markDesktopAuthCodeUsed(id: string): Promise<void> {
    await this.prisma.desktopAuthCode.update({
      where: { id },
      data: { usedAt: new Date() },
    });
  }

  async listCoupons(): Promise<CouponRecord[]> {
    const rows = await this.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((c) => ({
      code: c.code,
      percentOff: c.percentOff,
      maxUses: c.maxUses,
      usesCount: c.uses,
      creatorName: c.creatorName ?? 'Direct',
      active: c.active,
      createdAt: c.createdAt.toISOString(),
    }));
  }

  async getCouponByCode(code: string): Promise<CouponRecord | null> {
    const c = await this.prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
    if (!c) return null;
    return {
      code: c.code,
      percentOff: c.percentOff,
      maxUses: c.maxUses,
      usesCount: c.uses,
      creatorName: c.creatorName ?? 'Direct',
      active: c.active,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async upsertCoupon(input: {
    code: string;
    percentOff: number;
    maxUses: number;
    creatorName: string;
    active?: boolean;
  }): Promise<CouponRecord> {
    const code = input.code.trim().toUpperCase();
    const c = await this.prisma.coupon.upsert({
      where: { code },
      update: {
        percentOff: input.percentOff,
        maxUses: input.maxUses,
        creatorName: input.creatorName || 'Direct',
        active: input.active ?? true,
      },
      create: {
        code,
        percentOff: input.percentOff,
        maxUses: input.maxUses,
        creatorName: input.creatorName || 'Direct',
        active: input.active ?? true,
      },
    });
    return {
      code: c.code,
      percentOff: c.percentOff,
      maxUses: c.maxUses,
      usesCount: c.uses,
      creatorName: c.creatorName ?? 'Direct',
      active: c.active,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async deleteCoupon(code: string): Promise<void> {
    await this.prisma.coupon.deleteMany({ where: { code: code.trim().toUpperCase() } });
  }

  async getInAppBanner(): Promise<InAppBannerRecord> {
    const b = await this.prisma.inAppBanner.findUnique({ where: { id: 'singleton' } });
    if (!b) {
      return {
        enabled: false,
        level: 'accent',
        title: 'Krovex v0.2.0 Beta',
        message: 'New AI Auto-Config Engine, 92 reversible tweaks & FiveM PC-Check Guard live.',
        latestVersion: '0.2.0',
        changelog:
          '- AI Auto-Config Engine\n- 92 Reversible Tweaks\n- Ghost Devices Cleaner\n- Smart Game Boost Launcher',
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      enabled: b.enabled,
      level: (b.level as 'info' | 'warning' | 'accent') ?? 'info',
      title: b.title,
      message: b.message,
      latestVersion: b.latestVersion,
      changelog: b.changelog,
      updatedAt: b.updatedAt.toISOString(),
    };
  }

  async saveInAppBanner(input: Omit<InAppBannerRecord, 'updatedAt'>): Promise<InAppBannerRecord> {
    const b = await this.prisma.inAppBanner.upsert({
      where: { id: 'singleton' },
      update: input,
      create: { id: 'singleton', ...input },
    });
    return {
      enabled: b.enabled,
      level: (b.level as 'info' | 'warning' | 'accent') ?? 'info',
      title: b.title,
      message: b.message,
      latestVersion: b.latestVersion,
      changelog: b.changelog,
      updatedAt: b.updatedAt.toISOString(),
    };
  }

  async listHwidBlacklist(): Promise<HwidBlacklistRecord[]> {
    const rows = await this.prisma.hwidBlacklist.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((r) => ({
      hwid: r.hwidHash,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async isHwidBlacklisted(hwidHash: string): Promise<boolean> {
    const found = await this.prisma.hwidBlacklist.findUnique({ where: { hwidHash } });
    return Boolean(found);
  }

  async addHwidBlacklist(hwidHash: string, reason: string): Promise<HwidBlacklistRecord> {
    const row = await this.prisma.hwidBlacklist.upsert({
      where: { hwidHash },
      update: { reason },
      create: { hwidHash, reason },
    });
    return {
      hwid: row.hwidHash,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async removeHwidBlacklist(hwidHash: string): Promise<void> {
    await this.prisma.hwidBlacklist.deleteMany({ where: { hwidHash } });
  }

  private mapTicket(t: {
    id: string;
    userId: string;
    userEmail: string;
    username: string;
    category: string;
    subject: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    replies: { id: string; sender: string; author: string; message: string; createdAt: Date }[];
  }): SupportTicketRecord {
    return {
      id: t.id,
      userId: t.userId,
      userEmail: t.userEmail,
      username: t.username,
      category: t.category as SupportTicketRecord['category'],
      subject: t.subject,
      status: t.status as SupportTicketRecord['status'],
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      replies: t.replies.map((r) => ({
        id: r.id,
        sender: r.sender as 'customer' | 'staff',
        author: r.author,
        message: r.message,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async listSupportTickets(): Promise<SupportTicketRecord[]> {
    const rows = await this.prisma.supportTicket.findMany({
      orderBy: { updatedAt: 'desc' },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
    });
    return rows.map((t) => this.mapTicket(t));
  }

  async listSupportTicketsByUser(userId: string): Promise<SupportTicketRecord[]> {
    const rows = await this.prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
    });
    return rows.map((t) => this.mapTicket(t));
  }

  async findSupportTicketById(id: string): Promise<SupportTicketRecord | null> {
    const row = await this.prisma.supportTicket.findUnique({
      where: { id },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
    });
    return row ? this.mapTicket(row) : null;
  }

  async createSupportTicket(input: {
    id: string;
    userId: string;
    userEmail: string;
    username: string;
    category: SupportTicketRecord['category'];
    subject: string;
    initialMessage: string;
  }): Promise<SupportTicketRecord> {
    const row = await this.prisma.supportTicket.create({
      data: {
        id: input.id,
        userId: input.userId,
        userEmail: input.userEmail,
        username: input.username,
        category: input.category,
        subject: input.subject,
        status: 'OPEN',
        replies: {
          create: {
            sender: 'customer',
            author: input.username,
            message: input.initialMessage,
          },
        },
      },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
    });
    return this.mapTicket(row);
  }

  async addSupportTicketReply(input: {
    ticketId: string;
    sender: 'customer' | 'staff';
    author: string;
    message: string;
    status: SupportTicketRecord['status'];
  }): Promise<SupportTicketRecord | null> {
    try {
      const row = await this.prisma.supportTicket.update({
        where: { id: input.ticketId },
        data: {
          status: input.status,
          replies: {
            create: {
              sender: input.sender,
              author: input.author,
              message: input.message,
            },
          },
        },
        include: { replies: { orderBy: { createdAt: 'asc' } } },
      });
      return this.mapTicket(row);
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2025') return null;
      throw err;
    }
  }

  findDiscordLinkByDiscordId(discordId: string) {
    return this.prisma.discordLink.findUnique({
      where: { discordId },
      select: { discordId: true, licenseId: true },
    });
  }

  findDiscordLinkByLicenseId(licenseId: string) {
    return this.prisma.discordLink.findUnique({
      where: { licenseId },
      select: { discordId: true, licenseId: true },
    });
  }

  async upsertDiscordLink(discordId: string, licenseId: string): Promise<void> {
    await this.prisma.discordLink.upsert({
      where: { discordId },
      update: { licenseId },
      create: { discordId, licenseId },
    });
  }
}
