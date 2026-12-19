import { z } from 'zod';

export const TweakCategorySchema = z.enum(['performance', 'network', 'privacy']);
export type TweakCategory = z.infer<typeof TweakCategorySchema>;

export const TweakRiskSchema = z.enum(['safe', 'moderate', 'advanced']);
export type TweakRisk = z.infer<typeof TweakRiskSchema>;

export const TweakStepSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('registry'),
    hive: z.enum(['HKLM', 'HKCU']),
    path: z.string(),
    name: z.string(),
    valueType: z.enum(['DWORD', 'QWORD', 'STRING']),
    value: z.union([z.number(), z.string()]),
  }),
  z.object({
    type: z.literal('service'),
    serviceName: z.string(),
    startMode: z.enum(['Disabled', 'Manual', 'Automatic']),
  }),
  z.object({
    type: z.literal('powercfg'),
    action: z.enum(['set_high_performance', 'disable_core_parking', 'disable_usb_pcie_powersave']),
  }),
  z.object({
    type: z.literal('netsh'),
    command: z.string(),
    revertCommand: z.string(),
  }),
  z.object({
    type: z.literal('nic_registry'),
    name: z.string(),
    valueType: z.literal('DWORD'),
    value: z.number(),
  }),
  z.object({
    type: z.literal('dns'),
    primary: z.string(),
    secondary: z.string(),
  }),
]);

export type TweakStep = z.infer<typeof TweakStepSchema>;

export const TweakDefinitionSchema = z.object({
  id: z.string(),
  category: TweakCategorySchema,
  title: z.string(),
  description: z.string(),
  risk: TweakRiskSchema,
  recommended: z.boolean(),
  requiresReboot: z.boolean(),
  minWindowsBuild: z.number().int(),
  notes: z.string().optional(),
  steps: z.array(TweakStepSchema).min(1),
});

export type TweakDefinition = z.infer<typeof TweakDefinitionSchema>;

export interface TweakWithState extends TweakDefinition {
  applied: boolean;
  hasBackup: boolean;
  supported: boolean;
}

export interface TweakActionResult {
  ok: boolean;
  tweakId: string;
  applied?: boolean;
  requiresReboot?: boolean;
  error?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: 'apply' | 'revert' | 'restore_all' | 'restore_point' | 'verify';
  tweakId: string;
  target: string;
  oldValue: string;
  newValue: string;
  result: 'ok' | 'error' | 'skipped';
  message?: string;
}

export interface HelperStatus {
  connected: boolean;
  elevated: boolean;
  version: string;
  restorePointCreatedThisSession: boolean;
  rebootRequired: boolean;
}

export interface FiveMServiceStatus {
  name: string;
  displayName: string;
  status: string;
  startType: string;
  healthy: boolean;
  isDriver: boolean;
}

export interface FiveMPcCheckReport {
  ready: boolean;
  defenderHealthy: boolean;
  checkedAt: string;
  services: FiveMServiceStatus[];
  unhealthyCount: number;
  error?: string | null;
}
