import { app, safeStorage } from 'electron';
import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { hostname } from 'os';
import { dirname, join } from 'path';
import {
  LicenseActivationRequestSchema,
  type DesktopAuthState,
  type LicenseActivationResult,
  type LicenseInfo,
} from '@krovex/shared';
import type { HelperClient } from './helperClient';
import type { LocalStore } from './store';

interface VaultData {
  refreshTokenEnc?: string;
  accessTokenEnc?: string;
  lastOnlineValidatedMs?: number;
  lastSeenClockMs?: number;
  userEmail?: string;
  username?: string;
  licenseId?: string;
  plan?: string;
  keyMasked?: string;
  expiresAt?: string | null;
}

const OFFLINE_GRACE_MS = 72 * 60 * 60 * 1000; // 72 hours
const CLOCK_ROLLBACK_TOLERANCE_MS = 10 * 60 * 1000; // 10 minutes
const REVALIDATE_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes Always-Online heartbeat

const FRIENDLY_ERRORS: Record<string, string> = {
  INVALID_KEY_CHECKSUM: 'Invalid license key. Please double-check all 16 characters.',
  LICENSE_NOT_FOUND: 'License key not found. Check your receipt email or contact support.',
  LICENSE_EXPIRED: 'This license has expired. Renew your plan to continue.',
  LICENSE_REVOKED: 'This license has been revoked (refund, chargeback, or admin action).',
  LICENSE_SUSPENDED: 'This license is currently suspended. Contact Krovex support.',
  DEVICE_LIMIT_REACHED: 'Device limit reached. Deactivate another PC or reset HWID on the website.',
  HWID_MISMATCH: 'Hardware ID mismatch. Reset HWID from your account portal.',
  OFFLINE_GRACE_EXPIRED: '72-hour offline grace period expired. Connect to the internet to re-validate.',
  CLOCK_MANIPULATED: 'System clock rollback detected. Connect online to re-validate your license.',
  SERVER_UNREACHABLE: 'Unable to reach Krovex licensing server. Check your internet connection.',
};

export class LicenseClient {
  private readonly apiBaseUrl: string;
  private readonly vaultPath: string;
  private vault: VaultData;
  private revalidateTimer: NodeJS.Timeout | null = null;
  private cachedHwid: { hwid: string; shortHwid: string } | null = null;
  private authListeners = new Set<(state: DesktopAuthState) => void>();
  private consecutiveOfflineFailures = 0;
  private authState: DesktopAuthState;

  constructor(
    private readonly store: LocalStore,
    private readonly helper: HelperClient
  ) {
    this.apiBaseUrl = (process.env['KROVEX_API_URL'] ?? 'https://krovex-api.onrender.com').replace(/\/$/, '');
    this.vaultPath = join(app.getPath('userData'), 'license-vault.json');
    this.vault = this.loadVault();
    this.authState = this.createInitialAuthState();
  }

  private createInitialAuthState(): DesktopAuthState {
    if (!app.isPackaged && process.env['KROVEX_DEV_BYPASS_AUTH'] === '1') {
      return {
        authorized: true,
        status: 'AUTHORIZED',
        user: { email: 'dev@krovex.local', username: 'DevPreview' },
        licenseId: 'dev_local_license',
        plan: 'LIFETIME',
        keyMasked: 'KRVX-DEV-****-0001',
        expiresAt: null,
        lastHeartbeatAt: new Date().toISOString(),
        errorCode: null,
        errorMessage: null,
      };
    }
    return {
      authorized: false,
      status: 'UNAUTHENTICATED',
      user: this.vault.userEmail
        ? { email: this.vault.userEmail, username: this.vault.username ?? this.vault.userEmail }
        : null,
      licenseId: this.vault.licenseId ?? null,
      plan: this.vault.plan ?? null,
      keyMasked: this.vault.keyMasked ?? null,
      expiresAt: this.vault.expiresAt ?? null,
      lastHeartbeatAt: null,
      errorCode: null,
      errorMessage: null,
    };
  }

  private emitAuthState(next: DesktopAuthState): DesktopAuthState {
    this.authState = next;
    for (const cb of this.authListeners) {
      try {
        cb(next);
      } catch {
        // ignore listener errors
      }
    }
    return next;
  }

  onAuthStateChange(cb: (state: DesktopAuthState) => void): () => void {
    this.authListeners.add(cb);
    return () => this.authListeners.delete(cb);
  }

  getAuthState(): DesktopAuthState {
    return { ...this.authState };
  }

  isAuthorized(): boolean {
    if (!app.isPackaged && process.env['KROVEX_DEV_BYPASS_AUTH'] === '1') return true;
    return this.authState.authorized;
  }

  getActiveLicenseId(): string | null {
    return this.authState.licenseId;
  }

  getAccessToken(): string | null {
    return this.decryptSecret(this.vault.accessTokenEnc);
  }

  getApiBaseUrl(): string {
    return this.apiBaseUrl;
  }

  startBackgroundValidation(): void {
    if (this.vault.refreshTokenEnc) {
      void this.desktopHeartbeat();
    }
    if (this.revalidateTimer) return;
    this.revalidateTimer = setInterval(() => {
      if (this.vault.refreshTokenEnc) {
        void this.desktopHeartbeat();
      }
    }, REVALIDATE_INTERVAL_MS);
  }

  async desktopLogin(email: string, password: string): Promise<DesktopAuthState> {
    const hwid = await this.resolveHwid();
    try {
      const res = await fetch(`${this.apiBaseUrl}/v1/auth/desktop-login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          hwid: hwid.hwid,
          appVersion: app.getVersion(),
          deviceLabel: hostname(),
        }),
        signal: AbortSignal.timeout(45000),
      });

      const body = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        accessToken?: string;
        refreshToken?: string;
        user?: { email: string; username: string };
        license?: {
          id: string;
          keyMasked: string;
          plan: LicenseInfo['plan'];
          status: LicenseInfo['status'];
          expiresAt: string | null;
        };
      };

      if (!res.ok || !body.ok || !body.accessToken || !body.refreshToken || !body.license || !body.user) {
        const code = body.error ?? 'LOGIN_FAILED';
        const status: DesktopAuthState['status'] =
          code === 'NO_ACTIVE_LICENSE'
            ? 'NO_ACTIVE_LICENSE'
            : code === 'LICENSE_REVOKED' || code === 'LICENSE_SUSPENDED' || code === 'HWID_BLACKLISTED'
              ? 'REVOKED'
              : 'UNAUTHENTICATED';
        return this.emitAuthState({
          ...this.authState,
          authorized: false,
          status,
          errorCode: code,
          errorMessage: body.message ?? FRIENDLY_ERRORS[code] ?? `Login failed (${code}).`,
        });
      }

      return this.applyAuthorizedSession(body.accessToken, body.refreshToken, body.user, body.license, hwid.shortHwid);
    } catch {
      return this.emitAuthState({
        ...this.authState,
        authorized: false,
        status: 'OFFLINE',
        errorCode: 'SERVER_UNREACHABLE',
        errorMessage: FRIENDLY_ERRORS['SERVER_UNREACHABLE'] ?? 'Cannot reach Krovex API.',
      });
    }
  }

  async desktopExchangeCode(code: string): Promise<DesktopAuthState> {
    const hwid = await this.resolveHwid();
    try {
      const res = await fetch(`${this.apiBaseUrl}/v1/auth/desktop-exchange`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          code: code.trim(),
          hwid: hwid.hwid,
          appVersion: app.getVersion(),
          deviceLabel: hostname(),
        }),
        signal: AbortSignal.timeout(45000),
      });

      const body = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        accessToken?: string;
        refreshToken?: string;
        user?: { email: string; username: string };
        license?: {
          id: string;
          keyMasked: string;
          plan: LicenseInfo['plan'];
          status: LicenseInfo['status'];
          expiresAt: string | null;
        };
      };

      if (!res.ok || !body.ok || !body.accessToken || !body.refreshToken || !body.license || !body.user) {
        const errCode = body.error ?? 'EXCHANGE_FAILED';
        return this.emitAuthState({
          ...this.authState,
          authorized: false,
          status: errCode === 'NO_ACTIVE_LICENSE' ? 'NO_ACTIVE_LICENSE' : 'UNAUTHENTICATED',
          errorCode: errCode,
          errorMessage: body.message ?? `Browser sign-in failed (${errCode}).`,
        });
      }

      return this.applyAuthorizedSession(body.accessToken, body.refreshToken, body.user, body.license, hwid.shortHwid);
    } catch {
      return this.emitAuthState({
        ...this.authState,
        authorized: false,
        status: 'OFFLINE',
        errorCode: 'SERVER_UNREACHABLE',
        errorMessage: FRIENDLY_ERRORS['SERVER_UNREACHABLE'] ?? 'Cannot reach Krovex API.',
      });
    }
  }

  async desktopHeartbeat(): Promise<DesktopAuthState> {
    if (!app.isPackaged && process.env['KROVEX_DEV_BYPASS_AUTH'] === '1') {
      return this.getAuthState();
    }
    const refreshToken = this.decryptSecret(this.vault.refreshTokenEnc);
    if (!refreshToken) {
      return this.emitAuthState({
        ...this.createInitialAuthState(),
        authorized: false,
        status: 'UNAUTHENTICATED',
      });
    }

    const hwid = await this.resolveHwid();
    try {
      const res = await fetch(`${this.apiBaseUrl}/v1/auth/desktop-heartbeat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken, hwid: hwid.hwid }),
        signal: AbortSignal.timeout(30000),
      });
      const body = (await res.json()) as {
        ok?: boolean;
        error?: string;
        accessToken?: string;
        plan?: string;
        expiresAt?: string | null;
      };

      if (!res.ok || !body.ok || !body.accessToken) {
        const code = body.error ?? 'SESSION_EXPIRED';
        const isRevoked =
          code === 'LICENSE_REVOKED' ||
          code === 'LICENSE_SUSPENDED' ||
          code === 'LICENSE_EXPIRED' ||
          code === 'HWID_BLACKLISTED';
        return this.emitAuthState({
          ...this.authState,
          authorized: false,
          status: isRevoked ? 'REVOKED' : 'UNAUTHENTICATED',
          errorCode: code,
          errorMessage: FRIENDLY_ERRORS[code] ?? `Session rejected (${code}).`,
        });
      }

      this.consecutiveOfflineFailures = 0;
      const now = Date.now();
      this.vault.accessTokenEnc = this.encryptSecret(body.accessToken);
      this.vault.lastOnlineValidatedMs = now;
      this.vault.lastSeenClockMs = now;
      this.saveVault();

      return this.emitAuthState({
        authorized: true,
        status: 'AUTHORIZED',
        user: this.vault.userEmail
          ? { email: this.vault.userEmail, username: this.vault.username ?? this.vault.userEmail }
          : this.authState.user,
        licenseId: this.vault.licenseId ?? this.authState.licenseId,
        plan: body.plan ?? this.vault.plan ?? null,
        keyMasked: this.vault.keyMasked ?? null,
        expiresAt: body.expiresAt ?? this.vault.expiresAt ?? null,
        lastHeartbeatAt: new Date(now).toISOString(),
        errorCode: null,
        errorMessage: null,
      });
    } catch {
      this.consecutiveOfflineFailures += 1;
      // Always-Online: allow 1 transient glitch during active session, lock on startup or 2nd consecutive failure
      if (!this.authState.authorized || this.consecutiveOfflineFailures >= 2) {
        return this.emitAuthState({
          ...this.authState,
          authorized: false,
          status: 'OFFLINE',
          errorCode: 'SERVER_UNREACHABLE',
          errorMessage: FRIENDLY_ERRORS['SERVER_UNREACHABLE'] ?? 'Always-Online verification failed.',
        });
      }
      return this.getAuthState();
    }
  }

  async logoutAccount(): Promise<DesktopAuthState> {
    await this.deactivate();
    return this.emitAuthState({
      authorized: false,
      status: 'UNAUTHENTICATED',
      user: null,
      licenseId: null,
      plan: null,
      keyMasked: null,
      expiresAt: null,
      lastHeartbeatAt: null,
      errorCode: null,
      errorMessage: null,
    });
  }

  private applyAuthorizedSession(
    accessToken: string,
    refreshToken: string,
    user: { email: string; username: string },
    license: {
      id: string;
      keyMasked: string;
      plan: LicenseInfo['plan'];
      status: LicenseInfo['status'];
      expiresAt: string | null;
    },
    shortHwid: string
  ): DesktopAuthState {
    const now = Date.now();
    this.consecutiveOfflineFailures = 0;
    this.vault = {
      accessTokenEnc: this.encryptSecret(accessToken),
      refreshTokenEnc: this.encryptSecret(refreshToken),
      lastOnlineValidatedMs: now,
      lastSeenClockMs: now,
      userEmail: user.email,
      username: user.username,
      licenseId: license.id,
      plan: license.plan ?? undefined,
      keyMasked: license.keyMasked,
      expiresAt: license.expiresAt,
    };
    this.saveVault();

    this.store.setLicense({
      status: license.status,
      plan: license.plan,
      maskedKey: license.keyMasked,
      expiresAt: license.expiresAt,
      deviceLabel: hostname(),
      activatedAt: new Date(now).toISOString(),
      shortHwid,
      lastValidatedAt: new Date(now).toISOString(),
      offlineGraceHoursRemaining: 0,
      errorCode: null,
    });

    return this.emitAuthState({
      authorized: true,
      status: 'AUTHORIZED',
      user,
      licenseId: license.id,
      plan: license.plan ?? null,
      keyMasked: license.keyMasked,
      expiresAt: license.expiresAt,
      lastHeartbeatAt: new Date(now).toISOString(),
      errorCode: null,
      errorMessage: null,
    });
  }

  stop(): void {
    if (this.revalidateTimer) {
      clearInterval(this.revalidateTimer);
      this.revalidateTimer = null;
    }
  }

  private async resolveHwid(): Promise<{ hwid: string; shortHwid: string }> {
    if (this.cachedHwid) return this.cachedHwid;
    const fromHelper = await this.helper.getHwid().catch(() => null);
    if (fromHelper && fromHelper.hwid) {
      this.cachedHwid = { hwid: fromHelper.hwid, shortHwid: fromHelper.shortHwid };
      return this.cachedHwid;
    }

    // Fallback if helper is not built yet
    const fallbackHash = createHash('sha256')
      .update(`krovex-fallback:${hostname()}:${process.arch}`)
      .digest('hex');
    return {
      hwid: fallbackHash,
      shortHwid: `${fallbackHash.slice(0, 8).toUpperCase()}-${fallbackHash.slice(8, 16).toUpperCase()}`,
    };
  }

  async getLicenseInfo(): Promise<LicenseInfo> {
    const hwid = await this.resolveHwid();
    const current = this.store.getLicense();
    const graceRemaining = this.computeGraceHoursRemaining();

    return {
      ...current,
      shortHwid: hwid.shortHwid,
      lastValidatedAt: this.vault.lastOnlineValidatedMs
        ? new Date(this.vault.lastOnlineValidatedMs).toISOString()
        : null,
      offlineGraceHoursRemaining: current.status === 'ACTIVE' ? graceRemaining : null,
    };
  }

  async activate(rawKey: string): Promise<LicenseActivationResult> {
    const parsed = LicenseActivationRequestSchema.safeParse({ key: rawKey });
    if (!parsed.success) {
      return {
        ok: false,
        errorCode: 'INVALID_FORMAT',
        error: parsed.error.issues[0]?.message ?? 'Invalid key format.',
      };
    }

    const hwid = await this.resolveHwid();

    try {
      const res = await fetch(`${this.apiBaseUrl}/v1/license/activate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: parsed.data.key,
          hwid: hwid.hwid,
          appVersion: app.getVersion(),
          deviceLabel: hostname(),
        }),
        signal: AbortSignal.timeout(45000),
      });

      const body = (await res.json()) as {
        error?: string;
        accessToken?: string;
        refreshToken?: string;
        license?: {
          id?: string;
          status: LicenseInfo['status'];
          plan: LicenseInfo['plan'];
          maskedKey: string;
          expiresAt: string | null;
          deviceLabel: string;
        };
      };

      if (!res.ok || !body.license || !body.refreshToken || !body.accessToken) {
        const code = body.error ?? 'ACTIVATION_FAILED';
        return {
          ok: false,
          errorCode: code,
          error: FRIENDLY_ERRORS[code] ?? `Activation failed (${code}).`,
        };
      }

      const now = Date.now();
      this.consecutiveOfflineFailures = 0;
      this.vault = {
        accessTokenEnc: this.encryptSecret(body.accessToken),
        refreshTokenEnc: this.encryptSecret(body.refreshToken),
        lastOnlineValidatedMs: now,
        lastSeenClockMs: now,
        userEmail: this.vault.userEmail ?? 'license@krovex.gg',
        username: body.license.deviceLabel || hostname(),
        licenseId: body.license.id,
        plan: body.license.plan ?? undefined,
        keyMasked: body.license.maskedKey,
        expiresAt: body.license.expiresAt,
      };
      this.saveVault();

      const license = this.store.setLicense({
        status: body.license.status,
        plan: body.license.plan,
        maskedKey: body.license.maskedKey,
        expiresAt: body.license.expiresAt,
        deviceLabel: body.license.deviceLabel,
        activatedAt: new Date(now).toISOString(),
        shortHwid: hwid.shortHwid,
        lastValidatedAt: new Date(now).toISOString(),
        offlineGraceHoursRemaining: 72,
        errorCode: null,
      });

      this.emitAuthState({
        authorized: true,
        status: 'AUTHORIZED',
        user: {
          email: this.vault.userEmail ?? 'license@krovex.gg',
          username: body.license.deviceLabel || hostname(),
        },
        licenseId: body.license.id ?? null,
        plan: body.license.plan ?? null,
        keyMasked: body.license.maskedKey,
        expiresAt: body.license.expiresAt,
        lastHeartbeatAt: new Date(now).toISOString(),
        errorCode: null,
        errorMessage: null,
      });

      return { ok: true, license };
    } catch {
      return {
        ok: false,
        errorCode: 'SERVER_UNREACHABLE',
        error: FRIENDLY_ERRORS['SERVER_UNREACHABLE'],
      };
    }
  }

  async validate(): Promise<LicenseInfo> {
    const current = this.store.getLicense();
    const hwid = await this.resolveHwid();
    if (current.status === 'INACTIVE') {
      return { ...current, shortHwid: hwid.shortHwid };
    }

    const now = Date.now();
    // Clock rollback check
    if (
      this.vault.lastSeenClockMs &&
      now < this.vault.lastSeenClockMs - CLOCK_ROLLBACK_TOLERANCE_MS
    ) {
      return this.store.setLicense({
        ...current,
        status: 'SUSPENDED',
        shortHwid: hwid.shortHwid,
        errorCode: 'CLOCK_MANIPULATED',
      });
    }

    const refreshToken = this.decryptSecret(this.vault.refreshTokenEnc);
    if (!refreshToken) {
      return this.store.clearLicense();
    }

    try {
      const res = await fetch(`${this.apiBaseUrl}/v1/license/validate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken, hwid: hwid.hwid }),
        signal: AbortSignal.timeout(30000),
      });

      const body = (await res.json()) as {
        error?: string;
        accessToken?: string;
        refreshToken?: string;
        license?: {
          status: LicenseInfo['status'];
          plan: LicenseInfo['plan'];
          maskedKey: string;
          expiresAt: string | null;
          deviceLabel: string;
        };
      };

      if (!res.ok || !body.license || !body.refreshToken || !body.accessToken) {
        const code = body.error ?? 'VALIDATION_FAILED';
        const nextStatus: LicenseInfo['status'] =
          code === 'LICENSE_EXPIRED'
            ? 'EXPIRED'
            : code === 'LICENSE_REVOKED'
              ? 'REVOKED'
              : 'INACTIVE';

        return this.store.setLicense({
          ...current,
          status: nextStatus,
          shortHwid: hwid.shortHwid,
          errorCode: code,
        });
      }

      this.vault = {
        ...this.vault,
        accessTokenEnc: this.encryptSecret(body.accessToken),
        refreshTokenEnc: this.encryptSecret(body.refreshToken),
        lastOnlineValidatedMs: now,
        lastSeenClockMs: now,
        plan: body.license.plan ?? this.vault.plan,
        keyMasked: body.license.maskedKey ?? this.vault.keyMasked,
        expiresAt: body.license.expiresAt ?? this.vault.expiresAt,
      };
      this.saveVault();

      return this.store.setLicense({
        status: body.license.status,
        plan: body.license.plan,
        maskedKey: body.license.maskedKey,
        expiresAt: body.license.expiresAt,
        deviceLabel: body.license.deviceLabel,
        activatedAt: current.activatedAt,
        shortHwid: hwid.shortHwid,
        lastValidatedAt: new Date(now).toISOString(),
        offlineGraceHoursRemaining: 72,
        errorCode: null,
      });
    } catch {
      // Server unreachable: apply 72h offline grace window
      this.vault.lastSeenClockMs = Math.max(this.vault.lastSeenClockMs ?? 0, now);
      this.saveVault();

      const graceHours = this.computeGraceHoursRemaining();
      if (graceHours <= 0) {
        return this.store.setLicense({
          ...current,
          status: 'SUSPENDED',
          shortHwid: hwid.shortHwid,
          offlineGraceHoursRemaining: 0,
          errorCode: 'OFFLINE_GRACE_EXPIRED',
        });
      }

      return {
        ...current,
        shortHwid: hwid.shortHwid,
        offlineGraceHoursRemaining: graceHours,
        errorCode: 'SERVER_UNREACHABLE',
      };
    }
  }

  async deactivate(): Promise<LicenseInfo> {
    const hwid = await this.resolveHwid();
    const refreshToken = this.decryptSecret(this.vault.refreshTokenEnc);

    if (refreshToken) {
      await fetch(`${this.apiBaseUrl}/v1/license/deactivate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken, hwid: hwid.hwid }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
    }

    this.vault = {};
    this.saveVault();
    const cleared = this.store.clearLicense();
    this.emitAuthState({
      authorized: false,
      status: 'UNAUTHENTICATED',
      user: null,
      licenseId: null,
      plan: null,
      keyMasked: null,
      expiresAt: null,
      lastHeartbeatAt: null,
      errorCode: null,
      errorMessage: null,
    });
    return { ...cleared, shortHwid: hwid.shortHwid };
  }

  private computeGraceHoursRemaining(): number {
    if (!this.vault.lastOnlineValidatedMs) return 0;
    const elapsed = Date.now() - this.vault.lastOnlineValidatedMs;
    const remainingMs = Math.max(0, OFFLINE_GRACE_MS - elapsed);
    return Number((remainingMs / (60 * 60 * 1000)).toFixed(1));
  }

  private encryptSecret(plain: string): string {
    if (safeStorage.isEncryptionAvailable()) {
      return `dpapi:${safeStorage.encryptString(plain).toString('base64')}`;
    }
    return `b64:${Buffer.from(plain, 'utf-8').toString('base64')}`;
  }

  private decryptSecret(stored: string | undefined): string | null {
    if (!stored) return null;
    try {
      if (stored.startsWith('dpapi:') && safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(Buffer.from(stored.slice(6), 'base64'));
      }
      if (stored.startsWith('b64:')) {
        return Buffer.from(stored.slice(4), 'base64').toString('utf-8');
      }
      return null;
    } catch {
      return null;
    }
  }

  private loadVault(): VaultData {
    try {
      if (!existsSync(this.vaultPath)) return {};
      return JSON.parse(readFileSync(this.vaultPath, 'utf-8')) as VaultData;
    } catch {
      return {};
    }
  }

  private saveVault(): void {
    const dir = dirname(this.vaultPath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.vaultPath, JSON.stringify(this.vault, null, 2), 'utf-8');
  }
}
