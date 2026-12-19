import { z } from 'zod';
import { PingHostSchema } from './telemetry.schema.js';

export const LanguageSchema = z.enum(['en', 'it', 'es', 'fr', 'de', 'pt']);
export type Language = z.infer<typeof LanguageSchema>;

export const AppSettingsSchema = z.object({
  language: LanguageSchema,
  startWithWindows: z.boolean(),
  minimizeToTray: z.boolean(),
  autoUpdate: z.boolean(),
  onboardingCompleted: z.boolean(),
  sidebarCollapsed: z.boolean(),
  pingHost: PingHostSchema.default('1.1.1.1'),
});

export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const PartialAppSettingsSchema = AppSettingsSchema.partial();
export type PartialAppSettings = z.infer<typeof PartialAppSettingsSchema>;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  language: 'en',
  startWithWindows: false,
  minimizeToTray: true,
  autoUpdate: true,
  onboardingCompleted: false,
  sidebarCollapsed: false,
  pingHost: '1.1.1.1',
};
