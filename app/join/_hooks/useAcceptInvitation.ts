'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { acceptInvitationRequest } from '@/lib/api/organization-invitations';
import { logSafeError } from '@/lib/observability/safe-log';

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: ({ token, taxId }: { token: string; taxId: string }) =>
      acceptInvitationRequest(token, taxId),
    onError: (error) => {
      logSafeError('[join] falló aceptar la invitación', error);
      toast.error(
        getErrorMessage(
          error,
          translate('auth.join.acceptError'),
        ),
      );
    },
  });
}
