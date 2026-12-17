'use client';

/**
 * SIN USO fuera de `PersonalDocumentsForm`, que a su vez ya no lo monta ninguna ruta (ver la
 * nota en ese archivo).
 *
 * El alta de firma del flujo vigente es `identity/_hooks/useUploadSignatureImage`, que llama al
 * mismo endpoint pero sin INE, invalida además el estado de la credencial y NO redirige: la
 * pantalla de identidad se queda mostrando el resultado. Este hook redirige a
 * /dashboard/documents/create, comportamiento del onboarding anterior.
 */

import { translate } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { AxiosError } from 'axios';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/error-handler';
import { uploadPersonalDocumentsRequest } from '../_requests';

function getUploadErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError;
  if (axiosError.response?.status === 401) {
    return translate('personalDocuments.toasts.sessionExpired');
  }
  return getErrorMessage(
    error,
    translate('personalDocuments.toasts.uploadError'),
  );
}

export function useUploadPersonalDocuments() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadPersonalDocumentsRequest,
    onSuccess: () => {
      toast.success(translate('personalDocuments.toasts.uploaded'));
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      queryClient.invalidateQueries({ queryKey: ['onboardingProfile'] });
      router.push('/dashboard/documents/create');
    },
    onError: (error) => {
      toast.error(getUploadErrorMessage(error));
    },
  });
}
