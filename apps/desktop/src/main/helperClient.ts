import { app } from 'electron';
import { ChildProcess, spawn } from 'child_process';
import { randomBytes } from 'crypto';
import { existsSync } from 'fs';
import net from 'net';
import { join, resolve } from 'path';
import type {
  AuditLogEntry,
  BoostPreset,
  BoostStatus,
  CpuTopologyInfo,
  FanCurveConfig,
  FiveMPcCheckReport,
  GpuTuningActionResult,
  GpuTuningApplyRequest,
  GpuTuningInfo,
  HelperStatus,
  InterruptActionResult,
  PciInterruptApplyRequest,
  PciInterruptDevice,
  RunningAppCandidate,
  TweakActionResult,
  TweakWithState,
} from '@krovex/shared';

interface PipeResponse<T = unknown> {
  id: string;
  ok: boolean;
  error?: string;
  data?: T;
}

export class HelperClient {
  private pipeName = `krovex-helper-${randomBytes(6).toString('hex')}`;
  private sessionToken = randomBytes(32).toString('hex');
  private child: ChildProcess | null = null;
  private ready = false;
  private startPromise: Promise<boolean> | null = null;

  private findHelperExecutable(): string | null {
    const candidates = app.isPackaged
      ? [join(process.resourcesPath, 'helper', 'Krovex.Helper.exe')]
      : [
          resolve(app.getAppPath(), '../helper/bin/Debug/net8.0-windows/Krovex.Helper.exe'),
          resolve(app.getAppPath(), '../helper/bin/Release/net8.0-windows/Krovex.Helper.exe'),
          resolve(process.cwd(), '../helper/bin/Debug/net8.0-windows/Krovex.Helper.exe'),
        ];

    for (const candidate of candidates) {
      if (existsSync(candidate)) return candidate;
    }
    return null;
  }

  async ensureStarted(): Promise<boolean> {
    if (this.ready) {
      return true;
    }

    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = this.startInternal().finally(() => {
      this.startPromise = null;
    });
    return this.startPromise;
  }

  private async startInternal(): Promise<boolean> {
    const exe = this.findHelperExecutable();
    if (!exe) return false;

    this.pipeName = `krovex-helper-${randomBytes(6).toString('hex')}`;
    this.sessionToken = randomBytes(32).toString('hex');

    this.child = spawn(exe, ['--pipe', this.pipeName, '--token', this.sessionToken], {
      windowsHide: true,
      stdio: 'ignore',
    });

    this.child.on('exit', () => {
      this.ready = false;
      this.child = null;
    });

    this.ready = await this.waitForPipe(5000);
    return this.ready;
  }

  async requestElevation(): Promise<HelperStatus> {
    const exe = this.findHelperExecutable();
    if (!exe) {
      return {
        connected: false,
        elevated: false,
        version: '0.1.0',
        restorePointCreatedThisSession: false,
        rebootRequired: false,
      };
    }

    this.stop();
    this.pipeName = `krovex-helper-${randomBytes(6).toString('hex')}`;
    this.sessionToken = randomBytes(32).toString('hex');

    // Launch elevated via PowerShell Start-Process -Verb RunAs (triggers Windows UAC prompt)
    const argsList = `'--pipe','${this.pipeName}','--token','${this.sessionToken}'`;
    const psCmd = `Start-Process -FilePath '${exe.replace(/'/g, "''")}' -ArgumentList ${argsList} -Verb RunAs -WindowStyle Hidden`;

    spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], {
      windowsHide: true,
      stdio: 'ignore',
    });

    this.ready = await this.waitForPipe(15_000);
    if (!this.ready) {
      return {
        connected: false,
        elevated: false,
        version: '0.1.0',
        restorePointCreatedThisSession: false,
        rebootRequired: false,
      };
    }

    return this.getStatus();
  }

  stop(): void {
    const wasReady = this.ready;
    this.ready = false;
    if (wasReady) {
      // Ask helper (including elevated UAC instances) to shut down cleanly so GPU watchdog & Boost Dispose() run
      void this.requestOnce('shutdown', undefined, undefined, 1500).catch(() => {});
    }
    const childToKill = this.child;
    this.child = null;
    if (childToKill && !childToKill.killed) {
      setTimeout(() => {
        try {
          if (!childToKill.killed) childToKill.kill();
        } catch {
          // ignore
        }
      }, 300);
    }
  }

  async getStatus(): Promise<HelperStatus> {
    const ok = await this.ensureStarted();
    if (!ok) {
      return {
        connected: false,
        elevated: false,
        version: '0.1.0',
        restorePointCreatedThisSession: false,
        rebootRequired: false,
      };
    }
    return this.request<HelperStatus>('status');
  }

  async listTweaks(): Promise<TweakWithState[]> {
    const ok = await this.ensureStarted();
    if (!ok) return [];
    return this.request<TweakWithState[]>('tweaks.list');
  }

  async applyTweak(tweakId: string): Promise<TweakActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, tweakId, error: 'Krovex Helper is not running.' };
    return this.request<TweakActionResult>('tweaks.apply', tweakId);
  }

  async revertTweak(tweakId: string): Promise<TweakActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, tweakId, error: 'Krovex Helper is not running.' };
    return this.request<TweakActionResult>('tweaks.revert', tweakId);
  }

  async applyRecommended(): Promise<TweakActionResult[]> {
    const ok = await this.ensureStarted();
    if (!ok) return [];
    return this.request<TweakActionResult[]>('tweaks.applyRecommended');
  }

  async revertLast(): Promise<TweakActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, tweakId: '', error: 'Krovex Helper is not running.' };
    return this.request<TweakActionResult>('tweaks.revertLast');
  }

  async restoreAll(): Promise<TweakActionResult[]> {
    const ok = await this.ensureStarted();
    if (!ok) return [];
    return this.request<TweakActionResult[]>('tweaks.restoreAll');
  }

  async listLogs(): Promise<AuditLogEntry[]> {
    const ok = await this.ensureStarted();
    if (!ok) return [];
    return this.request<AuditLogEntry[]>('logs.list');
  }

  async boostStatus(): Promise<BoostStatus> {
    const fallback: BoostStatus = {
      active: false,
      preset: null,
      startedAt: null,
      activeGameName: null,
      timerResolutionActive: false,
      previousPowerPlan: null,
      closedProcesses: [],
      stepsLog: [],
    };
    const ok = await this.ensureStarted();
    if (!ok) return fallback;
    return this.request<BoostStatus>('boost.status');
  }

  async boostListApps(): Promise<RunningAppCandidate[]> {
    const ok = await this.ensureStarted();
    if (!ok) return [];
    return this.request<RunningAppCandidate[]>('boost.apps');
  }

  async boostStart(payload: {
    preset: BoostPreset;
    closeApps: string[];
    activeGameName?: string;
  }): Promise<BoostStatus> {
    const ok = await this.ensureStarted();
    if (!ok) {
      return {
        active: false,
        preset: null,
        startedAt: null,
        activeGameName: null,
        timerResolutionActive: false,
        previousPowerPlan: null,
        closedProcesses: [],
        stepsLog: ['Krovex Helper is not running.'],
      };
    }
    return this.request<BoostStatus>('boost.start', undefined, payload);
  }

  async boostStop(): Promise<BoostStatus> {
    const ok = await this.ensureStarted();
    if (!ok) {
      return {
        active: false,
        preset: null,
        startedAt: null,
        activeGameName: null,
        timerResolutionActive: false,
        previousPowerPlan: null,
        closedProcesses: [],
        stepsLog: [],
      };
    }
    return this.request<BoostStatus>('boost.stop');
  }

  async applyGameSettings(payload: {
    exePath: string;
    gpuHighPerformance: boolean;
    disableFso: boolean;
    ifeoHighPriority?: boolean;
  }): Promise<boolean> {
    const ok = await this.ensureStarted();
    if (!ok) return false;
    return this.request<boolean>('game.applySettings', undefined, payload);
  }

  async setGamePriority(exeName: string, priority: string): Promise<boolean> {
    const ok = await this.ensureStarted();
    if (!ok) return false;
    return this.request<boolean>('game.setPriority', undefined, { exeName, priority });
  }

  async applyCustomDns(primary: string, secondary: string): Promise<{ ok: boolean; error?: string }> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request<{ ok: boolean; error?: string }>('network.applyDns', undefined, {
      primary,
      secondary,
    });
  }

  async resetNetworkStack(): Promise<{ ok: boolean; error?: string }> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request<{ ok: boolean; error?: string }>('network.reset');
  }

  async getHwid(): Promise<{
    hwid: string;
    shortHwid: string;
    componentsCount: number;
    debuggerAttached: boolean;
  } | null> {
    const ok = await this.ensureStarted();
    if (!ok) return null;
    return this.request('system.hwid');
  }

  async repairSystemFiles(): Promise<{ ok: boolean; summary?: string; error?: string }> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request('system.repairHealth', undefined, undefined, 380_000);
  }

  async checkFiveMPcCheck(): Promise<FiveMPcCheckReport> {
    const ok = await this.ensureStarted();
    if (!ok) {
      return {
        ready: false,
        defenderHealthy: false,
        checkedAt: new Date().toISOString(),
        services: [],
        unhealthyCount: 0,
        error: 'Krovex Helper is not running.',
      };
    }
    return this.request<FiveMPcCheckReport>('fivem.pcCheckStatus');
  }

  async repairFiveMPcCheck(): Promise<FiveMPcCheckReport> {
    const ok = await this.ensureStarted();
    if (!ok) {
      return {
        ready: false,
        defenderHealthy: false,
        checkedAt: new Date().toISOString(),
        services: [],
        unhealthyCount: 0,
        error: 'Krovex Helper is not running.',
      };
    }
    return this.request<FiveMPcCheckReport>('fivem.pcCheckRepair', undefined, undefined, 60_000);
  }

  async getGpuInfo(): Promise<GpuTuningInfo> {
    const ok = await this.ensureStarted();
    if (!ok) {
      return {
        available: false,
        vendor: 'unknown',
        name: 'Helper Offline',
        driverVersion: '-',
        apiName: 'Offline',
        tempC: 0,
        powerW: 0,
        powerMinW: 100,
        powerDefaultW: 200,
        powerMaxW: 240,
        targetTempC: 83,
        targetTempMinC: 65,
        targetTempMaxC: 90,
        coreClockMHz: 0,
        memClockMHz: 0,
        coreOffsetMHz: 0,
        memOffsetMHz: 0,
        fanSpeedPct: 0,
        fanRpm: 0,
        fanCount: 2,
        supportsPowerLimit: false,
        supportsClocks: false,
        supportsFanControl: false,
        watchdogActive: true,
        voltageCurve: [],
        note: 'Krovex Helper is not running.',
      };
    }
    return this.request<GpuTuningInfo>('tuning.gpuInfo');
  }

  async applyGpuTuning(req: GpuTuningApplyRequest): Promise<GpuTuningActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request<GpuTuningActionResult>('tuning.gpuApply', undefined, req);
  }

  async resetGpuTuning(): Promise<GpuTuningActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request<GpuTuningActionResult>('tuning.gpuReset');
  }

  async getFanCurve(): Promise<FanCurveConfig> {
    const fallback: FanCurveConfig = {
      mode: 'default',
      presetName: 'Krovex Balanced',
      points: [
        { tempC: 0, fanPct: 30 },
        { tempC: 30, fanPct: 30 },
        { tempC: 50, fanPct: 55 },
        { tempC: 65, fanPct: 80 },
        { tempC: 78, fanPct: 100 },
      ],
    };
    const ok = await this.ensureStarted();
    if (!ok) return fallback;
    return this.request<FanCurveConfig>('tuning.fanGet');
  }

  async applyFanCurve(
    cfg: FanCurveConfig
  ): Promise<{ ok: boolean; config: FanCurveConfig; error?: string }> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, config: cfg, error: 'Krovex Helper is not running.' };
    return this.request('tuning.fanApply', undefined, cfg);
  }

  async getCpuTopology(): Promise<CpuTopologyInfo> {
    const ok = await this.ensureStarted();
    if (!ok) {
      return {
        logicalProcessors: 8,
        physicalCores: 4,
        pCoreThreads: [0, 1, 2, 3, 4, 5, 6, 7],
        eCoreThreads: [],
        modelName: 'Unknown Processor',
        maxClockMHz: 0,
        currentVoltageMv: null,
      };
    }
    return this.request<CpuTopologyInfo>('tuning.cpuTopology');
  }

  async listInterruptDevices(): Promise<PciInterruptDevice[]> {
    const ok = await this.ensureStarted();
    if (!ok) return [];
    return this.request<PciInterruptDevice[]>('tuning.interruptsList');
  }

  async applyInterruptPolicy(req: PciInterruptApplyRequest): Promise<InterruptActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request<InterruptActionResult>('tuning.interruptsApply', undefined, req);
  }

  async autoOptimizeInterrupts(): Promise<InterruptActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request<InterruptActionResult>('tuning.interruptsAuto');
  }

  async resetInterruptDevice(instanceId: string): Promise<InterruptActionResult> {
    const ok = await this.ensureStarted();
    if (!ok) return { ok: false, error: 'Krovex Helper is not running.' };
    return this.request<InterruptActionResult>('tuning.interruptsReset', instanceId);
  }

  private async waitForPipe(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        await this.request<string>('ping');
        return true;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    return false;
  }

  private async request<T>(
    method: string,
    tweakId?: string,
    payload?: unknown,
    timeoutMs = 25_000
  ): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.requestOnce<T>(method, tweakId, payload, timeoutMs);
      } catch (err) {
        lastError = err;
        const code = (err as NodeJS.ErrnoException)?.code;
        if ((code === 'ENOENT' || code === 'EPIPE') && attempt < 2) {
          await new Promise((r) => setTimeout(r, 120 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  }

  private requestOnce<T>(
    method: string,
    tweakId?: string,
    payload?: unknown,
    timeoutMs = 25_000
  ): Promise<T> {
    return new Promise((resolvePromise, reject) => {
      const pipePath = `\\\\.\\pipe\\${this.pipeName}`;
      const socket = net.createConnection(pipePath);
      const reqId = randomBytes(6).toString('hex');
      let buffer = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          socket.destroy();
          reject(new Error(`Helper request '${method}' timed out`));
        }
      }, timeoutMs);

      socket.on('connect', () => {
        const body = JSON.stringify({
          id: reqId,
          token: this.sessionToken,
          method,
          tweakId,
          payload,
        });
        socket.write(body + '\n');
      });

      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf-8');
        const idx = buffer.indexOf('\n');
        if (idx === -1) return;

        const line = buffer.slice(0, idx).trim();
        clearTimeout(timer);
        socket.end();

        if (settled) return;
        settled = true;

        try {
          const parsed = JSON.parse(line) as PipeResponse<T>;
          if (!parsed.ok) {
            reject(new Error(parsed.error ?? 'Helper returned an error'));
          } else {
            resolvePromise(parsed.data as T);
          }
        } catch (err) {
          reject(err);
        }
      });

      socket.on('error', (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          this.ready = false;
          reject(err);
        }
      });

      socket.on('close', () => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          this.ready = false;
          reject(new Error(`Helper pipe closed unexpectedly during '${method}'`));
        }
      });
    });
  }
}
