import { z } from 'zod';

export const createPermissionSchema = z.object({
  name: z.string().trim().min(1, { message: 'organization.permissions.validation.nameRequired' }),
});

export type CreatePermissionFormValues = z.infer<typeof createPermissionSchema>;
