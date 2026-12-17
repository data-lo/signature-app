import { z } from 'zod';

export const emailStepSchema = z.object({
  email: z
    .string()
    .min(1, 'auth.validation.emailRequired')
    .email('auth.validation.emailInvalid'),
});
export type EmailStepFormValues = z.infer<typeof emailStepSchema>;

export const otpStepSchema = z.object({
  code: z
    .string()
    .length(6, 'auth.validation.codeLength')
    .regex(/^\d+$/, 'auth.validation.codeDigits'),
});
export type OtpStepFormValues = z.infer<typeof otpStepSchema>;

export const resetStepSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'auth.validation.passwordMinLength'),
    confirmPassword: z.string().min(1, 'auth.validation.confirmNewPassword'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'auth.validation.passwordsMismatch',
    path: ['confirmPassword'],
  });
export type ResetStepFormValues = z.infer<typeof resetStepSchema>;
