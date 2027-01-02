'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { createOrganizationPermissionRequest } from '@/lib/api/organization-permissions';
import { logSafeError } from '@/lib/observability/safe-log';

export function useCreateOrganizationPermission(organizationId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) =>
      createOrganizationPermissionRequest(organizationId as string, name),
    onSuccess: () => {
      toast.success(translate('organization.permissions.toasts.created'));
      queryClient.invalidateQueries({
        queryKey: ['organizationPermissions', organizationId],
      });
    },
    onError: (error) => {
      logSafeError('[organization-permissions] falló crear el permiso', error);
      toast.error(
        getErrorMessage(
          error,
          translate('organization.permissions.toasts.createError'),
        ),
      );
    },
  });
}
