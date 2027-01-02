'use client';

import { translate, type MessageKey } from '@/lib/i18n/global-translator';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { useAuthStore } from '@/lib/store/useAuthStore';
import type {
  TaxDetails,
  TaxDetailsPayload,
} from '../_interfaces/tax-details.interface';
import { createTaxDetailsRequest, updateTaxDetailsRequest } from '../_requests';
import { taxDetailsQueryKey } from './useTaxDetails';

/** Confirmación al capturar los datos por primera vez. */
export const TAX_DETAILS_CREATED_MESSAGE: MessageKey = 'billing.toasts.created';

/** Confirmación al actualizar los datos existentes. */
export const TAX_DETAILS_UPDATED_MESSAGE: MessageKey = 'billing.toasts.updated';

/**
 * Guarda los datos fiscales de la cuenta activa: `POST` si aún no existen, `PUT` si ya existen.
 *
 * Al terminar bien escribe la respuesta en la caché de `useTaxDetails` (el backend devuelve el
 * registro completo, así que no hace falta pedirlo otra vez) y muestra la confirmación. Los
 * errores no se muestran aquí: el formulario los reparte entre sus campos (ver
 * `resolveTaxDetailsSaveError`).
 *
 * @param exists - Si la cuenta ya tiene datos fiscales (elige entre `PUT` y `POST`).
 * @returns La mutación de React Query; `mutate` recibe los seis campos ya normalizados.
 * @throws Nunca lanza; el error queda en la mutación.
 *
 * @example
 * ```ts
 * const saveMutation = useSaveTaxDetails(Boolean(taxDetails));
 * saveMutation.mutate(toTaxDetailsPayload(values));
 * ```
 */
export function useSaveTaxDetails(exists: boolean) {
  const queryClient = useQueryClient();
  const activeAccountId = useAuthStore((state) => state.activeAccount?.id);

  return useMutation({
    mutationFn: (payload: TaxDetailsPayload) =>
      exists
        ? updateTaxDetailsRequest(payload)
        : createTaxDetailsRequest(payload),
    onSuccess: (taxDetails: TaxDetails) => {
      queryClient.setQueryData(taxDetailsQueryKey(activeAccountId), taxDetails);
      toast.success(
        translate(
          exists ? TAX_DETAILS_UPDATED_MESSAGE : TAX_DETAILS_CREATED_MESSAGE,
        ),
      );
    },
  });
}
