'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { updateOrganizationPermissionRequest } from '@/lib/api/organization-permissions';
import { logSafeError } from '@/lib/observability/safe-log';

export function useUpdateOrganizationPermission(organizationId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      permissionId,
      changes,
    }: {
      permissionId: string;
      changes: { name?: string; isActive?: boolean };
    }) =>
      updateOrganizationPermissionRequest(
        organizationId as string,
        permissionId,
        changes,
      ),
    onSuccess: () => {
      toast.success(translate('organization.permissions.toasts.updated'));
      queryClient.invalidateQueries({
        queryKey: ['organizationPermissions', organizationId],
      });
    },
    onError: (error) => {
      logSafeError(
        '[organization-permissions] falló actualizar el permiso',
        error,
      );
      toast.error(
        getErrorMessage(
          error,
          translate('organization.permissions.toasts.updateError'),
        ),
      );
    },
  });
}
