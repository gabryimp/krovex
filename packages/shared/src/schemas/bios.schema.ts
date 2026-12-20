import { z } from 'zod';

export const BiosSystemInfoSchema = z.object({
  boardManufacturer: z.string(),
  boardModel: z.string(),
  biosVendor: z.string(),
  biosVersion: z.string(),
  biosReleaseDate: z.string(),
  cpuName: z.string(),
  cpuVendor: z.enum(['intel', 'amd', 'other']),
  ramType: z.enum(['DDR3', 'DDR4', 'DDR5', 'unknown']),
  ramSpeedMhz: z.number(),
  ramConfiguredSpeedMhz: z.number(),
  ramSticks: z.number(),
  ramTotalGb: z.number(),
  xmpLikelyDisabled: z.boolean(),
  xmpNote: z.string(),
  uefiMode: z.boolean().nullable(),
  secureBootEnabled: z.boolean().nullable(),
  tpmPresent: z.boolean().nullable(),
  virtualizationEnabled: z.boolean().nullable(),
  detectedAt: z.string(),
});

export type BiosSystemInfo = z.infer<typeof BiosSystemInfoSchema>;
