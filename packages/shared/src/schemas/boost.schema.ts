import { z } from 'zod';

export const BoostPresetSchema = z.enum(['competitive', 'balanced', 'streaming', 'laptop']);
export type BoostPreset = z.infer<typeof BoostPresetSchema>;

export const BoostStartRequestSchema = z.object({
  preset: BoostPresetSchema,
  closeApps: z.array(z.string()).default([]),
});
export type BoostStartRequest = z.infer<typeof BoostStartRequestSchema>;

export interface BoostStatus {
  active: boolean;
  preset: BoostPreset | null;
  startedAt: string | null;
  activeGameName: string | null;
  timerResolutionActive: boolean;
  previousPowerPlan: string | null;
  closedProcesses: string[];
  stepsLog: string[];
}

export interface RunningAppCandidate {
  name: string;
  processName: string;
  ramMb: number;
}
