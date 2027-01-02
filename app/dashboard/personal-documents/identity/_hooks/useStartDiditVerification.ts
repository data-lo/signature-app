'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { startDiditVerificationRequest } from '../_requests';
import { getReturnDocumentPath } from '../_return-to-document';
import { IDENTITY_VERIFICATION_QUERY_KEY } from './useIdentityVerification';

/**
 * Ruta a la que Didit devuelve al usuario al terminar. Es la misma pantalla: al volver, el
 * sondeo ya refleja el resultado del webhook sin que tenga que buscar dónde continuar.
 */
export const IDENTITY_RETURN_PATH = '/dashboard/personal-documents/identity';

export function useStartDiditVerification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      const returnTo = getReturnDocumentPath(window.location.search);
      const returnPath = returnTo ? `${IDENTITY_RETURN_PATH}?returnTo=${encodeURIComponent(returnTo)}` : IDENTITY_RETURN_PATH;
      return startDiditVerificationRequest(returnPath);
    },
    onSuccess: () => {
      /**
       * No se navega a Didit automáticamente: la pantalla pasa a mostrar el código QR, que es el
       * camino previsto para continuar en el celular. Un redirect forzado dejaría la
       * verificación abierta en la computadora, que es justo donde el usuario no tiene cámara
       * para su INE ni para la selfie.
       */
      queryClient.invalidateQueries({
        queryKey: IDENTITY_VERIFICATION_QUERY_KEY,
      });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          translate('identity.toasts.startError'),
        ),
      );
    },
  });
}
