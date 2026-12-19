import { z } from 'zod';

export const LicensePlanSchema = z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY', 'LIFETIME', 'TRIAL']);
export type LicensePlan = z.infer<typeof LicensePlanSchema>;

export const LicenseStatusSchema = z.enum(['ACTIVE', 'EXPIRED', 'REVOKED', 'SUSPENDED', 'INACTIVE']);
export type LicenseStatus = z.infer<typeof LicenseStatusSchema>;

export const LicenseKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/, {
    message: 'License key must match format XXXX-XXXX-XXXX-XXXX',
  });

export const LicenseInfoSchema = z.object({
  status: LicenseStatusSchema,
  plan: LicensePlanSchema.nullable(),
  maskedKey: z.string().nullable(),
  expiresAt: z.string().nullable(),
  deviceLabel: z.string(),
  activatedAt: z.string().nullable(),
  shortHwid: z.string().optional(),
  lastValidatedAt: z.string().nullable().optional(),
  offlineGraceHoursRemaining: z.number().nullable().optional(),
  errorCode: z.string().nullable().optional(),
});

export type LicenseInfo = z.infer<typeof LicenseInfoSchema>;

export const LicenseActivationRequestSchema = z.object({
  key: LicenseKeySchema,
});
export type LicenseActivationRequest = z.infer<typeof LicenseActivationRequestSchema>;

export const LicenseActivationResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
  errorCode: z.string().optional(),
  license: LicenseInfoSchema.optional(),
});
export type LicenseActivationResult = z.infer<typeof LicenseActivationResultSchema>;
