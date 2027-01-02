'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { deleteOrganizationPermissionRequest } from '@/lib/api/organization-permissions';
import { logSafeError } from '@/lib/observability/safe-log';

export function useDeleteOrganizationPermission(organizationId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (permissionId: string) =>
      deleteOrganizationPermissionRequest(
        organizationId as string,
        permissionId,
      ),
    onSuccess: () => {
      toast.success(translate('organization.permissions.toasts.deleted'));
      queryClient.invalidateQueries({
        queryKey: ['organizationPermissions', organizationId],
      });
    },
    onError: (error) => {
      logSafeError(
        '[organization-permissions] falló eliminar el permiso',
        error,
      );
      toast.error(
        getErrorMessage(
          error,
          translate('organization.permissions.toasts.deleteError'),
        ),
      );
    },
  });
}
