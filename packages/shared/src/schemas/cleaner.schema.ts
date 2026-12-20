import { z } from 'zod';

export const CleanerCategoryIdSchema = z.enum([
  'user_temp',
  'windows_temp',
  'browser_cache',
  'discord_cache',
  'steam_epic_cache',
  'gpu_shader_cache',
  'fivem_cache',
  'crash_dumps',
  'windows_error_reports',
  'thumbnails',
  'delivery_optimization',
  'windows_update_cache',
  'recycle_bin',
  'old_logs',
]);
export type CleanerCategoryId = z.infer<typeof CleanerCategoryIdSchema>;

export interface CleanerScanCategory {
  id: CleanerCategoryId;
  name: string;
  description: string;
  bytes: number;
  fileCount: number;
  requiresAdmin: boolean;
  defaultSelected: boolean;
}

export interface CleanerScanResult {
  scannedAt: string;
  totalBytes: number;
  totalFiles: number;
  categories: CleanerScanCategory[];
}

export const CleanerRunRequestSchema = z.object({
  categoryIds: z.array(CleanerCategoryIdSchema).min(1),
  dryRun: z.boolean().default(false),
});
export type CleanerRunRequest = z.infer<typeof CleanerRunRequestSchema>;

export interface CleanerRunResult {
  dryRun: boolean;
  freedBytes: number;
  deletedFiles: number;
  skippedLockedFiles: number;
  errors: string[];
}

export interface StartupItem {
  id: string;
  name: string;
  command: string;
  source: 'HKCU\\Run' | 'HKLM\\Run' | 'StartupFolder' | 'StoreApp';
  enabled: boolean;
  impact: 'low' | 'medium' | 'high';
  canToggle: boolean;
}

export interface GhostDeviceEntry {
  instanceId: string;
  name: string;
  deviceClass: string;
}

export interface GhostDevicesScanResult {
  scannedAt: string;
  count: number;
  devices: GhostDeviceEntry[];
}

export interface GhostDevicesRemoveResult {
  ok: boolean;
  removedCount: number;
  failedCount: number;
  error?: string;
}

export interface RamCleanResult {
  ok: boolean;
  freedMb: number;
  freeBeforeMb: number;
  freeAfterMb: number;
  trimmedProcesses: number;
  error?: string;
}

export interface ActiveProcessEntry {
  pid: number;
  name: string;
  ramMb: number;
  protected: boolean;
}
