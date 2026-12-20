import { execFile, spawn, type ChildProcess } from 'child_process';
import { promisify } from 'util';
import os from 'os';
import si, { type Systeminformation } from 'systeminformation';
import {
  PingHostSchema,
  type HealthBreakdownItem,
  type SystemSummary,
  type TelemetrySample,
} from '@krovex/shared';

const execFileAsync = promisify(execFile);

interface GpuReading {
  usagePercent: number | null;
  vramUsedMb: number | null;
  vramTotalMb: number | null;
  tempC: number | null;
  source: 'nvidia-smi' | 'systeminformation' | 'unavailable';
}

interface PingWindowEntry {
  ok: boolean;
  ms: number | null;
}

export class TelemetryService {
  private timer: NodeJS.Timeout | null = null;
  private isPolling = false;
  private tickInFlight = false;
  private tickCount = 0;

  private pingHost: string;
  private pingWindow: PingWindowEntry[] = [];

  private summaryCache: SystemSummary | null = null;
  private latestSample: TelemetrySample | null = null;

  private nvidiaSmiAvailable: boolean | null = null;
  private gpuCache: GpuReading = {
    usagePercent: null,
    vramUsedMb: null,
    vramTotalMb: null,
    tempC: null,
    source: 'unavailable',
  };
  private diskCache = { usedPercent: 0, freeGb: 0, totalGb: 0 };
  private cpuTempCache: number | null = null;
  private processCountCache = 0;
  private powerPlanCache = 'Unknown';
  private cpuBaseSpeedGhz = 0;

  // Persistent native Windows PDH reader matching Task Manager (% Processor Utility, live Turbo GHz, process count)
  private pdhProc: ChildProcess | null = null;
  private pdhStdoutBuf = '';
  private winTaskMgrCache: {
    cpuUtilPct: number | null;
    liveGhz: number | null;
    processes: number | null;
    updatedAt: number;
  } = { cpuUtilPct: null, liveGhz: null, processes: null, updatedAt: 0 };

  private onSampleCallback: ((sample: TelemetrySample) => void) | null = null;

  constructor(initialPingHost = '1.1.1.1') {
    this.pingHost = PingHostSchema.catch('1.1.1.1').parse(initialPingHost);
  }

  setOnSample(callback: (sample: TelemetrySample) => void): void {
    this.onSampleCallback = callback;
  }

  setPingHost(rawHost: string): string {
    const validated = PingHostSchema.parse(rawHost);
    if (validated !== this.pingHost) {
      this.pingHost = validated;
      this.pingWindow = [];
    }
    return this.pingHost;
  }

  getLatest(): TelemetrySample | null {
    return this.latestSample;
  }

  async getSummary(): Promise<SystemSummary> {
    if (this.summaryCache) {
      return { ...this.summaryCache, powerPlan: this.powerPlanCache };
    }

    const [osInfo, cpu, graphics, disks, powerPlan, battery, defaultIface] = await Promise.all([
      si.osInfo().catch(() => null),
      si.cpu().catch(() => null),
      si.graphics().catch(() => null),
      si.diskLayout().catch(() => []),
      this.detectPowerPlan(),
      si.battery().catch(() => null),
      si.networkInterfaces('default').catch(() => null),
    ]);

    this.powerPlanCache = powerPlan;
    this.cpuBaseSpeedGhz = cpu?.speed ?? 0;

    const primaryGpu =
      graphics?.controllers.find((c) => /nvidia|amd|radeon|rtx|gtx|arc/i.test(c.model)) ??
      graphics?.controllers[0];

    const primaryDisk = disks[0];
    const totalDiskBytes = disks.reduce((acc, d) => acc + (d.size || 0), 0);
    const diskType = primaryDisk
      ? `${primaryDisk.interfaceType || ''} ${primaryDisk.type || ''}`.trim() || 'SSD'
      : 'Unknown';

    this.summaryCache = {
      osDistro: osInfo?.distro || 'Windows',
      osRelease: osInfo?.release || '',
      osBuild: osInfo?.build || '',
      cpuBrand: cpu ? `${cpu.manufacturer} ${cpu.brand}`.trim() : os.cpus()[0]?.model ?? 'Unknown CPU',
      cpuCores: cpu?.cores ?? os.cpus().length,
      cpuPhysicalCores: cpu?.physicalCores ?? Math.max(1, Math.floor(os.cpus().length / 2)),
      gpuModel: primaryGpu?.model || 'Integrated / Unknown GPU',
      gpuVramMb: primaryGpu?.vram ?? null,
      ramTotalGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
      diskType,
      diskSizeGb: Math.round(totalDiskBytes / 1024 ** 3),
      powerPlan,
      gpuVendor: detectGpuVendor(
        `${primaryGpu?.vendor ?? ''} ${primaryGpu?.model ?? ''}`
      ),
      isLaptop: Boolean(battery?.hasBattery),
      networkType: detectNetworkType(defaultIface),
      osBuildNumber: Number.parseInt(String(osInfo?.build ?? '').split('.')[0] ?? '', 10) || 0,
    };

    return { ...this.summaryCache };
  }

  start(): void {
    if (this.isPolling) return;
    this.isPolling = true;
    this.startWindowsPdhSampler();
    void this.tick();
    this.timer = setInterval(() => {
      void this.tick();
    }, 1500);
  }

  stop(): void {
    this.isPolling = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.pdhProc) {
      try {
        this.pdhProc.kill();
      } catch {
        // ignore
      }
      this.pdhProc = null;
    }
  }

  private startWindowsPdhSampler(): void {
    if (process.platform !== 'win32' || this.pdhProc) return;
    const ps = `
$code = @"
using System;
using System.Runtime.InteropServices;
public class KxPdh {
  [DllImport("pdh.dll")] public static extern uint PdhOpenQuery(IntPtr ds, IntPtr ud, out IntPtr q);
  [DllImport("pdh.dll", CharSet=CharSet.Unicode)] public static extern uint PdhAddEnglishCounterW(IntPtr q, string path, IntPtr ud, out IntPtr c);
  [DllImport("pdh.dll")] public static extern uint PdhCollectQueryData(IntPtr q);
  [DllImport("pdh.dll")] public static extern uint PdhGetFormattedCounterValue(IntPtr c, uint fmt, out uint type, out PDH_FMT_COUNTERVALUE val);
  [StructLayout(LayoutKind.Explicit)]
  public struct PDH_FMT_COUNTERVALUE {
    [FieldOffset(0)] public uint CStatus;
    [FieldOffset(8)] public double doubleValue;
  }
}
"@
Add-Type -TypeDefinition $code
$q = [IntPtr]::Zero; $cUtil = [IntPtr]::Zero; $cPerf = [IntPtr]::Zero
[KxPdh]::PdhOpenQuery([IntPtr]::Zero, [IntPtr]::Zero, [ref]$q) | Out-Null
[KxPdh]::PdhAddEnglishCounterW($q, '\\Processor Information(_Total)\\% Processor Utility', [IntPtr]::Zero, [ref]$cUtil) | Out-Null
[KxPdh]::PdhAddEnglishCounterW($q, '\\Processor Information(_Total)\\% Processor Performance', [IntPtr]::Zero, [ref]$cPerf) | Out-Null
$baseMhz = (Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty MaxClockSpeed)
if (-not $baseMhz -or $baseMhz -le 0) { $baseMhz = 3000 }
[KxPdh]::PdhCollectQueryData($q) | Out-Null
while ($true) {
  Start-Sleep -Milliseconds 1500
  [KxPdh]::PdhCollectQueryData($q) | Out-Null
  $t = 0
  $vU = New-Object KxPdh+PDH_FMT_COUNTERVALUE
  $vP = New-Object KxPdh+PDH_FMT_COUNTERVALUE
  [KxPdh]::PdhGetFormattedCounterValue($cUtil, 0x00000200, [ref]$t, [ref]$vU) | Out-Null
  [KxPdh]::PdhGetFormattedCounterValue($cPerf, 0x00000200, [ref]$t, [ref]$vP) | Out-Null
  $cpuPct = [math]::Min(100, [math]::Max(0, [math]::Round($vU.doubleValue)))
  $liveGhz = [math]::Round(($baseMhz / 1000.0) * ($vP.doubleValue / 100.0), 2)
  $procs = (Get-Process -ErrorAction SilentlyContinue).Count
  $json = ([PSCustomObject]@{ cpuUtilPct = $cpuPct; liveGhz = $liveGhz; processes = $procs } | ConvertTo-Json -Compress)
  [Console]::Out.WriteLine($json)
}
`.trim();

    try {
      const encoded = Buffer.from(ps, 'utf16le').toString('base64');
      const proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
        { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
      );
      this.pdhProc = proc;
      proc.stdout?.on('data', (chunk: Buffer) => {
        this.pdhStdoutBuf += chunk.toString('utf-8');
        const lines = this.pdhStdoutBuf.split(/\r?\n/);
        this.pdhStdoutBuf = lines.pop() ?? '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('{')) continue;
          try {
            const parsed = JSON.parse(line) as {
              cpuUtilPct?: number;
              liveGhz?: number;
              processes?: number;
            };
            this.winTaskMgrCache = {
              cpuUtilPct:
                typeof parsed.cpuUtilPct === 'number' && Number.isFinite(parsed.cpuUtilPct)
                  ? Math.max(0, Math.min(100, Math.round(parsed.cpuUtilPct)))
                  : null,
              liveGhz:
                typeof parsed.liveGhz === 'number' && Number.isFinite(parsed.liveGhz) && parsed.liveGhz > 0
                  ? Number(parsed.liveGhz.toFixed(2))
                  : null,
              processes:
                typeof parsed.processes === 'number' && Number.isFinite(parsed.processes) && parsed.processes > 0
                  ? Math.round(parsed.processes)
                  : null,
              updatedAt: Date.now(),
            };
            if (this.winTaskMgrCache.processes !== null) {
              this.processCountCache = this.winTaskMgrCache.processes;
            }
          } catch {
            // ignore malformed line
          }
        }
      });
      proc.on('exit', () => {
        if (this.pdhProc === proc) {
          this.pdhProc = null;
        }
      });
    } catch {
      this.pdhProc = null;
    }
  }

  private async tick(): Promise<void> {
    if (!this.isPolling || this.tickInFlight) return;
    this.tickInFlight = true;
    const step = this.tickCount++;

    try {
      // Lightweight 2.5s metrics (avoid spawning heavy PowerShell/WMI processes every second)
      const [load, netStats, pingResult] = await Promise.all([
        si.currentLoad().catch(() => null),
        si.networkStats().catch(() => []),
        step % 2 === 0
          ? this.pingOnce(this.pingHost)
          : Promise.resolve(this.pingWindow[this.pingWindow.length - 1] ?? { ok: false, ms: null }),
      ]);

      // Heavier metrics heavily throttled so Krovex uses near-0% CPU while running/gaming
      const slowTasks: Promise<void>[] = [];

      if (step % 2 === 0) {
        slowTasks.push(
          this.readGpu().then((g) => {
            this.gpuCache = g;
          })
        );
      }

      if (step % 6 === 0) {
        slowTasks.push(
          si
            .cpuTemperature()
            .then((t) => {
              this.cpuTempCache =
                typeof t.main === 'number' && t.main > 0 && t.main < 120 ? Math.round(t.main) : null;
            })
            .catch(() => {})
        );
      }

      if (step % 12 === 0) {
        slowTasks.push(
          si
            .processes()
            .then((p) => {
              this.processCountCache = p.all || 0;
            })
            .catch(() => {})
        );
      }

      if (step % 24 === 0) {
        slowTasks.push(
          si
            .fsSize()
            .then((drives) => {
              const primary =
                drives.find((d) => d.mount.toUpperCase().startsWith('C:')) ?? drives[0];
              if (primary && primary.size > 0) {
                const totalGb = primary.size / 1024 ** 3;
                const freeGb = primary.available / 1024 ** 3;
                this.diskCache = {
                  usedPercent: Math.round(primary.use),
                  freeGb: Number(freeGb.toFixed(1)),
                  totalGb: Math.round(totalGb),
                };
              }
            })
            .catch(() => {})
        );
      }

      if (step % 36 === 0) {
        slowTasks.push(
          this.detectPowerPlan().then((plan) => {
            this.powerPlanCache = plan;
          })
        );
      }

      if (slowTasks.length > 0) {
        await Promise.all(slowTasks);
      }

      // Record ping sample in 60s rolling window
      this.pingWindow.push(pingResult);
      if (this.pingWindow.length > 60) {
        this.pingWindow.shift();
      }

      const { jitterMs, packetLossPercent } = this.computePingStats();

      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      const ramTotalGb = Number((totalMem / 1024 ** 3).toFixed(1));
      const ramUsedGb = Number((usedMem / 1024 ** 3).toFixed(1));
      const ramPercent = Math.round((usedMem / totalMem) * 100);

      const pdhFresh = Date.now() - this.winTaskMgrCache.updatedAt < 6000;
      const cpuTotal =
        pdhFresh && this.winTaskMgrCache.cpuUtilPct !== null
          ? this.winTaskMgrCache.cpuUtilPct
          : Math.round(load?.currentLoad ?? 0);
      const cpuPerCore = (load?.cpus ?? []).map((c) => Math.round(c.load));
      const cpuSpeedGhz =
        pdhFresh && this.winTaskMgrCache.liveGhz !== null
          ? this.winTaskMgrCache.liveGhz
          : Number((this.cpuBaseSpeedGhz || (os.cpus()[0]?.speed ?? 0) / 1000).toFixed(2));

      const rxBytesSec = netStats.reduce((sum, n) => sum + Math.max(0, n.rx_sec || 0), 0);
      const txBytesSec = netStats.reduce((sum, n) => sum + Math.max(0, n.tx_sec || 0), 0);
      const netDownMbps = Number(((rxBytesSec * 8) / 1_000_000).toFixed(2));
      const netUpMbps = Number(((txBytesSec * 8) / 1_000_000).toFixed(2));

      const { score: healthScore, breakdown: healthBreakdown } = this.computeHealthScore({
        powerPlan: this.powerPlanCache,
        cpuTotal,
        ramPercent,
        diskFreePct: this.diskCache.totalGb > 0 ? 100 - this.diskCache.usedPercent : 50,
      });

      const sample: TelemetrySample = {
        timestamp: Date.now(),
        cpuTotal,
        cpuPerCore,
        cpuSpeedGhz,
        cpuTempC: this.cpuTempCache,
        ramUsedGb,
        ramTotalGb,
        ramPercent,
        gpuUsagePercent: this.gpuCache.usagePercent,
        gpuVramUsedMb: this.gpuCache.vramUsedMb,
        gpuVramTotalMb: this.gpuCache.vramTotalMb,
        gpuTempC: this.gpuCache.tempC,
        gpuSource: this.gpuCache.source,
        diskUsedPercent: this.diskCache.usedPercent,
        diskFreeGb: this.diskCache.freeGb,
        diskTotalGb: this.diskCache.totalGb,
        netDownMbps,
        netUpMbps,
        pingHost: this.pingHost,
        pingMs: pingResult.ms,
        jitterMs,
        packetLossPercent,
        processCount: this.processCountCache,
        healthScore,
        healthBreakdown,
      };

      this.latestSample = sample;
      this.onSampleCallback?.(sample);
    } finally {
      this.tickInFlight = false;
    }
  }

  private async readGpu(): Promise<GpuReading> {
    if (this.nvidiaSmiAvailable !== false) {
      try {
        const { stdout } = await execFileAsync(
          'nvidia-smi',
          [
            '--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu',
            '--format=csv,noheader,nounits',
          ],
          { timeout: 1500, windowsHide: true }
        );
        const firstLine = stdout.trim().split(/\r?\n/)[0];
        if (firstLine) {
          const [util, memUsed, memTotal, temp] = firstLine
            .split(',')
            .map((v) => Number.parseFloat(v.trim()));
          this.nvidiaSmiAvailable = true;
          const toInt = (v: number | undefined): number | null =>
            typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null;
          return {
            usagePercent: toInt(util),
            vramUsedMb: toInt(memUsed),
            vramTotalMb: toInt(memTotal),
            tempC: toInt(temp),
            source: 'nvidia-smi',
          };
        }
      } catch {
        this.nvidiaSmiAvailable = false;
      }
    }

    // Fallback via systeminformation graphics()
    try {
      const graphics = await si.graphics();
      const ctrl =
        graphics.controllers.find((c) => /nvidia|amd|radeon|rtx|gtx|arc/i.test(c.model)) ??
        graphics.controllers[0];
      if (ctrl) {
        return {
          usagePercent:
            typeof ctrl.utilizationGpu === 'number' ? Math.round(ctrl.utilizationGpu) : null,
          vramUsedMb: typeof ctrl.memoryUsed === 'number' ? Math.round(ctrl.memoryUsed) : null,
          vramTotalMb:
            typeof ctrl.memoryTotal === 'number'
              ? Math.round(ctrl.memoryTotal)
              : typeof ctrl.vram === 'number'
                ? Math.round(ctrl.vram)
                : null,
          tempC: typeof ctrl.temperatureGpu === 'number' ? Math.round(ctrl.temperatureGpu) : null,
          source: 'systeminformation',
        };
      }
    } catch {
      // ignore
    }

    return {
      usagePercent: null,
      vramUsedMb: null,
      vramTotalMb: null,
      tempC: null,
      source: 'unavailable',
    };
  }

  private async detectPowerPlan(): Promise<string> {
    if (process.platform !== 'win32') return 'Standard';
    try {
      const { stdout } = await execFileAsync('powercfg', ['/getactivescheme'], {
        timeout: 1500,
        windowsHide: true,
      });
      const match = stdout.match(/\(([^)]+)\)/);
      return match?.[1]?.trim() || 'Balanced';
    } catch {
      return 'Unknown';
    }
  }

  private async pingOnce(host: string): Promise<PingWindowEntry> {
    try {
      const args = process.platform === 'win32' ? ['-n', '1', '-w', '800', host] : ['-c', '1', '-W', '1', host];
      const { stdout } = await execFileAsync('ping', args, {
        timeout: 1200,
        windowsHide: true,
      });

      // Matches "time=14ms", "time<1ms", "durata=14ms", "tempo=14ms", "time=14.2 ms"
      const ltMatch = stdout.match(/(?:time|tempo|durata|zeit|temps)\s*<\s*1\s*ms/i);
      if (ltMatch) {
        return { ok: true, ms: 0.5 };
      }

      const match = stdout.match(/(?:time|tempo|durata|zeit|temps)\s*[=:]\s*(\d+(?:[.,]\d+)?)\s*ms/i);
      if (match?.[1]) {
        const ms = Number.parseFloat(match[1].replace(',', '.'));
        if (Number.isFinite(ms)) {
          return { ok: true, ms: Number(ms.toFixed(1)) };
        }
      }
      return { ok: false, ms: null };
    } catch {
      return { ok: false, ms: null };
    }
  }

  private computePingStats(): { jitterMs: number; packetLossPercent: number } {
    const recent = this.pingWindow.slice(-30);
    if (recent.length === 0) return { jitterMs: 0, packetLossPercent: 0 };

    const lost = recent.filter((e) => !e.ok).length;
    const packetLossPercent = Number(((lost / recent.length) * 100).toFixed(1));

    const validMs = recent
      .slice(-15)
      .filter((e): e is { ok: true; ms: number } => e.ok && e.ms !== null)
      .map((e) => e.ms);

    if (validMs.length < 2) {
      return { jitterMs: 0, packetLossPercent };
    }

    let diffSum = 0;
    for (let i = 1; i < validMs.length; i++) {
      diffSum += Math.abs(validMs[i]! - validMs[i - 1]!);
    }
    const jitterMs = Number((diffSum / (validMs.length - 1)).toFixed(1));

    return { jitterMs, packetLossPercent };
  }

  private computeHealthScore(input: {
    powerPlan: string;
    cpuTotal: number;
    ramPercent: number;
    diskFreePct: number;
  }): { score: number; breakdown: HealthBreakdownItem[] } {
    // 1. Power Plan (25 pts)
    const isHighPerf = /high|ultimate|prestazioni elevate|eccellenti|amd ryzen/i.test(input.powerPlan);
    const isBalanced = /balanced|bilanciato/i.test(input.powerPlan);
    const powerScore = isHighPerf ? 25 : isBalanced ? 16 : 8;
    const powerStatus = isHighPerf ? 'good' : isBalanced ? 'warn' : 'bad';

    // 2. Background Load (30 pts)
    const loadPenalty =
      (input.cpuTotal > 50 ? 18 : input.cpuTotal > 25 ? 10 : input.cpuTotal > 12 ? 4 : 0) +
      (input.ramPercent > 85 ? 10 : input.ramPercent > 70 ? 5 : 0);
    const loadScore = Math.max(4, 30 - loadPenalty);
    const loadStatus = loadScore >= 24 ? 'good' : loadScore >= 16 ? 'warn' : 'bad';

    // 3. Free Disk Space (25 pts)
    const diskScore =
      input.diskFreePct >= 25 ? 25 : input.diskFreePct >= 15 ? 18 : input.diskFreePct >= 10 ? 10 : 4;
    const diskStatus = diskScore >= 20 ? 'good' : diskScore >= 14 ? 'warn' : 'bad';

    // 4. Pending Tweaks (20 pts â€” connected to real Tweak Engine in Module 3)
    const tweakScore = 12;
    const tweakStatus: 'warn' = 'warn';

    const breakdown: HealthBreakdownItem[] = [
      {
        id: 'power_plan',
        label: 'Power plan',
        score: powerScore,
        maxScore: 25,
        detail: input.powerPlan,
        status: powerStatus,
      },
      {
        id: 'background_load',
        label: 'Background load',
        score: loadScore,
        maxScore: 30,
        detail: `CPU ${input.cpuTotal}% · RAM ${input.ramPercent}%`,
        status: loadStatus,
      },
      {
        id: 'disk_space',
        label: 'Free disk space',
        score: diskScore,
        maxScore: 25,
        detail: `${Math.round(input.diskFreePct)}% free`,
        status: diskStatus,
      },
      {
        id: 'pending_tweaks',
        label: 'System tweaks',
        score: tweakScore,
        maxScore: 20,
        detail: 'Baseline (Module 3)',
        status: tweakStatus,
      },
    ];

    const score = breakdown.reduce((sum, item) => sum + item.score, 0);
    return { score, breakdown };
  }
}

function detectGpuVendor(text: string): SystemSummary['gpuVendor'] {
  if (/nvidia|geforce|rtx|gtx|quadro/i.test(text)) return 'nvidia';
  if (/\bamd\b|radeon|advanced micro devices|ati\b/i.test(text)) return 'amd';
  if (/intel|\barc\b|iris|uhd graphics/i.test(text)) return 'intel';
  return 'unknown';
}

function detectNetworkType(
  data: Systeminformation.NetworkInterfacesData | Systeminformation.NetworkInterfacesData[] | null
): SystemSummary['networkType'] {
  const iface = Array.isArray(data) ? data[0] : data;
  if (!iface) return 'unknown';
  const label = `${iface.type ?? ''} ${iface.iface ?? ''} ${iface.ifaceName ?? ''}`;
  if (/wireless|wi-?fi|wlan|802\.11/i.test(label)) return 'wireless';
  if (/wired|ethernet|realtek|intel\(r\) ethernet|killer e/i.test(label)) return 'wired';
  return 'unknown';
}
