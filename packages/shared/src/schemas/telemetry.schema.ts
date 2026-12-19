import { z } from 'zod';

export const PingHostSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9.-]+$/, {
    message: 'Host must contain only letters, digits, dots, or hyphens',
  });

export interface SystemSummary {
  osDistro: string;
  osRelease: string;
  osBuild: string;
  cpuBrand: string;
  cpuCores: number;
  cpuPhysicalCores: number;
  gpuModel: string;
  gpuVramMb: number | null;
  ramTotalGb: number;
  diskType: string;
  diskSizeGb: number;
  powerPlan: string;
  /** Primary GPU vendor detected from the adapter model string. */
  gpuVendor: 'nvidia' | 'amd' | 'intel' | 'unknown';
  /** True when a system battery is present (laptop / handheld). */
  isLaptop: boolean;
  /** Active default network adapter type. */
  networkType: 'wired' | 'wireless' | 'unknown';
  /** Numeric Windows build (e.g. 22631). 0 when unknown. */
  osBuildNumber: number;
}

export interface HealthBreakdownItem {
  id: 'power_plan' | 'background_load' | 'disk_space' | 'pending_tweaks';
  label: string;
  score: number;
  maxScore: number;
  detail: string;
  status: 'good' | 'warn' | 'bad';
}

export interface TelemetrySample {
  timestamp: number;
  cpuTotal: number;
  cpuPerCore: number[];
  cpuSpeedGhz: number;
  cpuTempC: number | null;
  ramUsedGb: number;
  ramTotalGb: number;
  ramPercent: number;
  gpuUsagePercent: number | null;
  gpuVramUsedMb: number | null;
  gpuVramTotalMb: number | null;
  gpuTempC: number | null;
  gpuSource: 'nvidia-smi' | 'systeminformation' | 'unavailable';
  diskUsedPercent: number;
  diskFreeGb: number;
  diskTotalGb: number;
  netDownMbps: number;
  netUpMbps: number;
  pingHost: string;
  pingMs: number | null;
  jitterMs: number;
  packetLossPercent: number;
  processCount: number;
  healthScore: number;
  healthBreakdown: HealthBreakdownItem[];
}

export const BenchmarkSnapshotSchema = z.object({
  id: z.enum(['before', 'after']),
  capturedAt: z.string(),
  pingHost: z.string(),
  pingMs: z.number().nullable(),
  jitterMs: z.number(),
  cpuIdlePercent: z.number(),
  ramUsedGb: z.number(),
  processCount: z.number(),
  healthScore: z.number(),
});

export type BenchmarkSnapshot = z.infer<typeof BenchmarkSnapshotSchema>;

export const BenchmarkPairSchema = z.object({
  before: BenchmarkSnapshotSchema.nullable(),
  after: BenchmarkSnapshotSchema.nullable(),
});

export type BenchmarkPair = z.infer<typeof BenchmarkPairSchema>;
