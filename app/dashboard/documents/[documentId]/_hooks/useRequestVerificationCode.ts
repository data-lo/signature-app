'use client';

import { translate, type MessageKey } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { requestVerificationCodeRequest } from '../_requests';

export const UNDELIVERED_CODE_MESSAGE: MessageKey =
  'documentDetail.verification.undelivered';

/**
 * El código se emite aunque el correo no salga (ver `requestVerificationCodeRequest`): en ese
 * caso se avisa con un toast de advertencia en vez de uno de éxito, pero la mutación se resuelve
 * igual para que la pantalla muestre el campo del código y el botón de reenvío — antes esto era
 * un 500 que dejaba al firmante encerrado.
 */
export function useRequestVerificationCode(documentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => requestVerificationCodeRequest(documentId),
    onSuccess: (data) => {
      if (data.emailDelivered) {
        toast.success(translate('documentDetail.toasts.codeSent'));
      } else {
        toast(translate(UNDELIVERED_CODE_MESSAGE), { icon: '⚠️' });
      }
      queryClient.invalidateQueries({
        queryKey: ['documentDetail', documentId],
      });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          translate('documentDetail.errors.requestCode'),
        ),
      );
    },
  });
}
