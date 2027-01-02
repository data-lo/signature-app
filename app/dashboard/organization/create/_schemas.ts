import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().trim().toUpperCase().min(1, { message: 'organization.create.validation.nameRequired' }),
  organizationName: z
    .string()
    .trim()
    .min(1, { message: 'organization.create.validation.legalNameRequired' }),
});

export type CreateOrganizationFormValues = z.infer<
  typeof createOrganizationSchema
>;
