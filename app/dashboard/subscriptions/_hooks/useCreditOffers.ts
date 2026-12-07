'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getCreditOffersRequest } from '../_requests';

/**
 * La cuenta forma parte de la llave por lo mismo que en `useBillingAccess`: las ofertas dependen
 * del plan de la cuenta ACTIVA, así que sin ella el caché serviría las de la cuenta anterior al
 * cambiar de cuenta — y ofrecería tarifas de Premium a quien acaba de moverse a su cuenta Free.
 *
 * @param accountId - Cuenta activa.
 * @returns La llave de React Query.
 *
 * @example
 * ```ts
 * creditOffersQueryKey('cuenta-1'); // ['creditOffers', 'cuenta-1']
 * ```
 */
export function creditOffersQueryKey(accountId: string | undefined) {
  return ['creditOffers', accountId] as const;
}

/**
 * La oferta de cada tipo de crédito (`document`, `biometric`) que la cuenta activa puede comprar.
 *
 * **Se consulta sólo cuando hace falta.** El parámetro `enabled` existe para que la pantalla no
 * pida el catálogo hasta que lo necesite.
 *
 * Una llave en `null` es "sin oferta de ese tipo", que es distinto de un error de la consulta
 * (`isError`): la pantalla explica cada caso por separado. Qué ofertas llegan lo decide el backend
 * a partir del plan vigente; acá no se filtra nada.
 *
 * @param options.enabled - Si la consulta debe correr; por omisión sí.
 * @returns La consulta de React Query con `CreditOffers` en `data`.
 *
 * @example
 * ```tsx
 * const { data } = useCreditOffers();
 * const offer = data?.biometric ?? null;
 * ```
 */
export function useCreditOffers({
  enabled = true,
}: { enabled?: boolean } = {}) {
  const activeAccountId = useAuthStore((state) => state.activeAccount?.id);

  return useQuery({
    queryKey: creditOffersQueryKey(activeAccountId),
    queryFn: getCreditOffersRequest,
    /**
     * Sin cuenta activa la petición saldría sin `X-Account-Id` y el backend responde 400. Pasa en
     * cada carga del dashboard, mientras el tenant se rehidrata desde localStorage.
     */
    enabled: enabled && Boolean(activeAccountId),
  });
}
