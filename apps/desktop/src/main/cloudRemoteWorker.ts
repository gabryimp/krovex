import { app } from 'electron';
import { hostname } from 'os';
import type { UpdateCheckResult } from '@krovex/shared';
import type { LicenseClient } from './licenseClient';
import type { TelemetryService } from './telemetry';

export type RemoteActionHandler = (action: string) => Promise<void>;

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export class CloudRemoteWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly licenseClient: LicenseClient,
    private readonly telemetry: TelemetryService,
    private readonly getBoostActive: () => boolean,
    private readonly onAction: RemoteActionHandler
  ) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, 15_000);
    void this.tick();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    if (!this.licenseClient.isAuthorized()) return;
    const licenseId = this.licenseClient.getActiveLicenseId();
    if (!licenseId) return;

    this.running = true;
    const apiBase = this.licenseClient.getApiBaseUrl();
    const accessToken = this.licenseClient.getAccessToken();
    const authHeaders: Record<string, string> = accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : {};
    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(v)));
    try {
      const sample = this.telemetry.getLatest();
      await fetch(`${apiBase}/v1/remote/heartbeat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          licenseId,
          deviceLabel: hostname(),
          cpuPercent: clamp(sample?.cpuTotal ?? 0, 0, 100),
          gpuTempC: clamp(sample?.gpuTempC ?? 0, 0, 120),
          gpuPowerW: 0,
          pingMs: clamp(sample?.pingMs ?? 0, 0, 2000),
          boostActive: this.getBoostActive(),
          fiveMReady: true,
        }),
        signal: AbortSignal.timeout(20000),
      }).catch(() => {});

      const pollRes = await fetch(`${apiBase}/v1/remote/poll/${encodeURIComponent(licenseId)}`, {
        headers: authHeaders,
        signal: AbortSignal.timeout(20000),
      });
      if (pollRes.ok) {
        const data = (await pollRes.json()) as {
          commands?: Array<{ id: string; action: string }>;
        };
        if (Array.isArray(data.commands)) {
          for (const cmd of data.commands) {
            try {
              await this.onAction(cmd.action);
            } catch {
              // ignore individual action errors
            }
          }
        }
      }
    } catch {
      // silent retry on next tick
    } finally {
      this.running = false;
    }
  }

  async checkForUpdates(): Promise<UpdateCheckResult> {
    const currentVersion = app.getVersion();
    const apiBase = this.licenseClient.getApiBaseUrl();
    const webUrl = (process.env['KROVEX_WEB_URL'] ?? 'https://krovex-tau.vercel.app').replace(/\/$/, '');
    try {
      const res = await fetch(`${apiBase}/v1/public/banner`, {
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          latestVersion?: string;
          changelog?: string;
        };
        const latestVersion = data.latestVersion ?? currentVersion;
        return {
          currentVersion,
          latestVersion,
          updateAvailable: compareSemver(latestVersion, currentVersion) > 0,
          changelog: data.changelog ?? '',
          downloadUrl: `${webUrl}/download`,
        };
      }
    } catch {
      // ignore offline check
    }
    return {
      currentVersion,
      latestVersion: currentVersion,
      updateAvailable: false,
      changelog: '',
      downloadUrl: `${webUrl}/download`,
    };
  }
}
