'use client';

import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '@/lib/store/useAuthStore';
import { getTaxDetailsRequest } from '../_requests';

/**
 * Llave de la consulta de datos fiscales, por cuenta activa: al cambiar de cuenta se pide la de
 * la nueva y no se muestra la anterior.
 *
 * @param accountId - Cuenta activa.
 * @returns La llave de React Query.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * taxDetailsQueryKey('acc-1'); // ['taxDetails', 'acc-1']
 * ```
 */
export function taxDetailsQueryKey(accountId: string | undefined) {
  return ['taxDetails', accountId] as const;
}

/**
 * Consulta los datos fiscales de la cuenta activa. `data` es `null` cuando aún no se capturan.
 *
 * @param options.enabled - Si se consulta (p. ej. sólo con `BILLING.READ`).
 * @returns La consulta de React Query.
 * @throws Nunca lanza; el error queda en la consulta.
 *
 * @example
 * ```ts
 * const taxDetailsQuery = useTaxDetails({ enabled: can('BILLING.READ') });
 * ```
 */
export function useTaxDetails({ enabled = true }: { enabled?: boolean } = {}) {
  const activeAccountId = useAuthStore((state) => state.activeAccount?.id);

  return useQuery({
    queryKey: taxDetailsQueryKey(activeAccountId),
    queryFn: getTaxDetailsRequest,
    enabled: enabled && Boolean(activeAccountId),
  });
}
