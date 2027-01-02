import { z } from 'zod';

export const inviteMemberSchema = z.object({
  email: z
    .string()
    .min(1, 'members.validation.emailRequired')
    .email('members.validation.emailInvalid'),
  roleId: z.string().min(1, 'members.validation.roleRequired'),
});

export type InviteMemberFormValues = z.infer<typeof inviteMemberSchema>;
