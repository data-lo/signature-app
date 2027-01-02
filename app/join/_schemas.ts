import { z } from 'zod';

export const rfcSchema = z.object({
  taxId: z
    .string()
    .min(12, 'auth.validation.taxIdLength')
    .max(13, 'auth.validation.taxIdLength')
    .regex(/^[A-Za-z0-9]+$/, 'auth.validation.taxIdAlphanumeric'),
});

export type RfcFormValues = z.infer<typeof rfcSchema>;
