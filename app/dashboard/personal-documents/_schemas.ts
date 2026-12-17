import { z } from 'zod';

// Espeja los límites reales del backend (src/common/constants/file-upload.constants.ts en
// signature-server): 10MB para imágenes de buena calidad, 20MB para PDFs de buena calidad —
// la INE acepta ambos formatos, así que usa el límite más generoso de los dos.
const MAX_INE_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_SIGNATURE_SIZE_BYTES = 10 * 1024 * 1024;

const INE_ALLOWED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
];

export const ineFileSchema = z
  .instanceof(File, { message: 'personalDocuments.validation.ineRequired' })
  .refine((file) => INE_ALLOWED_TYPES.includes(file.type), {
    message: 'personalDocuments.validation.ineFormat',
  })
  .refine((file) => file.size <= MAX_INE_SIZE_BYTES, {
    message: 'personalDocuments.validation.ineSize',
  });

export const signatureFileSchema = z
  .instanceof(File, { message: 'personalDocuments.validation.signatureRequired' })
  .refine((file) => file.type === 'image/png', {
    message: 'personalDocuments.validation.signatureFormat',
  })
  .refine((file) => file.size <= MAX_SIGNATURE_SIZE_BYTES, {
    message: 'personalDocuments.validation.signatureSize',
  });

export const personalDocumentsSchema = z.object({
  ineFile: ineFileSchema.optional(),
  signatureFile: signatureFileSchema,
});

export type PersonalDocumentsFormValues = z.infer<
  typeof personalDocumentsSchema
>;

export const updatePersonalInfoSchema = z.object({
  phoneNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{7,15}$/, {
      message: 'personalDocuments.validation.phone',
    }),
  secondaryEmail: z
    .string()
    .trim()
    .email({ message: 'personalDocuments.validation.email' }),
});

export type UpdatePersonalInfoFormValues = z.infer<
  typeof updatePersonalInfoSchema
>;

/**
 * Cambio de contraseña desde configuración. La contraseña actual solo se exige presente: quién
 * decide si es la correcta es el backend, y adelantar acá cualquier regla de forma sobre ella
 * dejaría fuera a quien se registró antes de que esa regla existiera.
 */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'personalDocuments.validation.currentPasswordRequired'),
    newPassword: z
      .string()
      .min(8, 'personalDocuments.validation.passwordMinLength'),
    confirmPassword: z.string().min(1, 'personalDocuments.validation.confirmPasswordRequired'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'personalDocuments.validation.passwordMismatch',
    path: ['confirmPassword'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
