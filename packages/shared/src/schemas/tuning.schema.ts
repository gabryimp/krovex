import { z } from 'zod';

export type GpuVendor = 'nvidia' | 'amd' | 'intel' | 'unknown';
export type FanCurveMode = 'default' | 'always' | 'ingame';
export type PciDeviceClass = 'gpu' | 'nic' | 'usb' | 'nvme' | 'audio';
export type PciDevicePriority = 'Undefined' | 'Low' | 'Normal' | 'High';
export type PciInterruptPolicy = 'Default' | 'SpecifiedProcessors';

export const FanCurvePointSchema = z.object({
  tempC: z.number().min(0).max(100),
  fanPct: z.number().min(0).max(100),
});
export type FanCurvePoint = z.infer<typeof FanCurvePointSchema>;

export const FanCurveConfigSchema = z.object({
  mode: z.enum(['default', 'always', 'ingame']),
  presetName: z.string().min(1).max(64),
  points: z.array(FanCurvePointSchema).min(2).max(8),
});
export type FanCurveConfig = z.infer<typeof FanCurveConfigSchema>;

export const VoltageCurvePointSchema = z.object({
  voltageMv: z.number().min(700).max(1250),
  clockMHz: z.number().min(300).max(3600),
});
export type VoltageCurvePoint = z.infer<typeof VoltageCurvePointSchema>;

export const GpuTuningApplyRequestSchema = z.object({
  powerLimitW: z.number().min(30).max(650).optional(),
  targetTempC: z.number().min(55).max(95).optional(),
  coreOffsetMHz: z.number().min(-500).max(500).optional(),
  memOffsetMHz: z.number().min(-1000).max(1500).optional(),
  voltageCurve: z.array(VoltageCurvePointSchema).max(10).optional(),
  watchdogEnabled: z.boolean().default(true),
});
export type GpuTuningApplyRequest = z.infer<typeof GpuTuningApplyRequestSchema>;

export interface GpuTuningInfo {
  available: boolean;
  vendor: GpuVendor;
  name: string;
  driverVersion: string;
  apiName: string;
  tempC: number;
  powerW: number;
  powerMinW: number;
  powerDefaultW: number;
  powerMaxW: number;
  targetTempC: number;
  targetTempMinC: number;
  targetTempMaxC: number;
  coreClockMHz: number;
  memClockMHz: number;
  coreOffsetMHz: number;
  memOffsetMHz: number;
  fanSpeedPct: number;
  fanRpm: number;
  fanCount: number;
  supportsPowerLimit: boolean;
  supportsClocks: boolean;
  supportsFanControl: boolean;
  watchdogActive: boolean;
  voltageCurve: VoltageCurvePoint[];
  note?: string | null;
}

export interface GpuTuningActionResult {
  ok: boolean;
  appliedSummary?: string;
  error?: string;
  info?: GpuTuningInfo;
}

export interface CpuTopologyInfo {
  logicalProcessors: number;
  physicalCores: number;
  pCoreThreads: number[];
  eCoreThreads: number[];
  modelName: string;
  maxClockMHz: number;
  currentVoltageMv: number | null;
}

export interface PciInterruptDevice {
  instanceId: string;
  friendlyName: string;
  deviceClass: PciDeviceClass;
  msiSupported: boolean;
  msiEnabled: boolean;
  msiLimit: number;
  devicePriority: PciDevicePriority;
  interruptPolicy: PciInterruptPolicy;
  affinityThreads: number[];
  hasBackup: boolean;
}

export const PciInterruptApplyRequestSchema = z.object({
  instanceId: z.string().min(4),
  msiEnabled: z.boolean(),
  msiLimit: z.number().int().min(0).max(2048),
  devicePriority: z.enum(['Undefined', 'Low', 'Normal', 'High']),
  interruptPolicy: z.enum(['Default', 'SpecifiedProcessors']),
  affinityThreads: z.array(z.number().int().min(0).max(255)),
});
export type PciInterruptApplyRequest = z.infer<typeof PciInterruptApplyRequestSchema>;

export interface InterruptActionResult {
  ok: boolean;
  rebootRequired?: boolean;
  summary?: string;
  error?: string;
}
