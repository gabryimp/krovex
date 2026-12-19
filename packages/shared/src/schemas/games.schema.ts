import { z } from 'zod';
import { BoostPresetSchema } from './boost.schema.js';

export const GamePlatformSchema = z.enum([
  'steam',
  'epic',
  'riot',
  'battlenet',
  'ea',
  'ubisoft',
  'standalone',
  'manual',
]);
export type GamePlatform = z.infer<typeof GamePlatformSchema>;

export const CpuPrioritySchema = z.enum(['Normal', 'AboveNormal', 'High']);
export type CpuPriority = z.infer<typeof CpuPrioritySchema>;

export const RoutingRegionSchema = z.enum([
  'none',
  'auto',
  'eu-south',
  'eu-central',
  'eu-west',
  'eu-north',
  'na-east',
  'na-west',
]);
export type RoutingRegion = z.infer<typeof RoutingRegionSchema>;

export const GameProfileSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  cpuPriority: CpuPrioritySchema.default('High'),
  ifeoHighPriority: z.boolean().default(false),
  gpuHighPerformance: z.boolean().default(true),
  disableFso: z.boolean().default(false),
  autoBoostPreset: z.union([BoostPresetSchema, z.literal('none')]).default('competitive'),
  routingRegion: RoutingRegionSchema.default('none'),
});
export type GameProfileSettings = z.infer<typeof GameProfileSettingsSchema>;

export const GameEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  platform: GamePlatformSchema,
  installDir: z.string(),
  exePath: z.string().nullable(),
  exeName: z.string().nullable(),
  coverDataUrl: z.string().nullable(),
  steamAppId: z.string().nullable().optional(),
  lastPlayed: z.string().nullable().optional(),
  profile: GameProfileSettingsSchema,
});
export type GameEntry = z.infer<typeof GameEntrySchema>;

export interface WatcherStatus {
  watching: boolean;
  activeGameId: string | null;
  activeGameName: string | null;
}
