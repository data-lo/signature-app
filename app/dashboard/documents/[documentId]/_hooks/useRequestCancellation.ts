'use client';

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { requestCancellationRequest } from '../_requests';

export function useRequestCancellation(documentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => requestCancellationRequest(documentId),
    onSuccess: () => {
      toast.success(translate('documentDetail.toasts.cancellationRequested'));
      queryClient.invalidateQueries({
        queryKey: ['documentDetail', documentId],
      });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          translate('documentDetail.errors.requestCancellation'),
        ),
      );
    },
  });
}
