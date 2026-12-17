'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { confirmCancellationRequest } from '../_requests';

export function useConfirmCancellation(documentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => confirmCancellationRequest(documentId),
    onSuccess: () => {
      toast.success(translate('documentDetail.toasts.cancelled'));
      queryClient.invalidateQueries({
        queryKey: ['documentDetail', documentId],
      });
      // Confirmar la cancelación cambia el bucket del documento (signed_documents →
      // cancelled_documents), así que la URL prefirmada cacheada apunta a un bucket que ya no
      // corresponde — ver el mismo razonamiento en useSignDocument.
      queryClient.invalidateQueries({
        queryKey: ['documentFileUrl', documentId],
      });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          translate('documentDetail.errors.confirmCancellation'),
        ),
      );
    },
  });
}
