'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { organizationRolesQueryKey } from '@/lib/hooks/useOrganizationRoles';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import {
  updateOrganizationRoleRequest,
  type SaveOrganizationRoleValues,
} from '@/lib/api/organization-roles';
import { logSafeError } from '@/lib/observability/safe-log';

export function useUpdateOrganizationRole(organizationId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      roleId,
      changes,
    }: {
      roleId: string;
      changes: Partial<SaveOrganizationRoleValues>;
    }) =>
      updateOrganizationRoleRequest(organizationId as string, roleId, changes),
    onSuccess: () => {
      toast.success(translate('organization.roles.toasts.updated'));
      queryClient.invalidateQueries({
        queryKey: organizationRolesQueryKey(organizationId),
      });
    },
    onError: (error) => {
      logSafeError('[organization-roles] falló actualizar el rol', error);
      toast.error(
        getErrorMessage(
          error,
          translate('organization.roles.toasts.updateError'),
        ),
      );
    },
  });
}
