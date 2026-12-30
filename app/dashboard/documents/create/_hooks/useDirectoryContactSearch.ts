'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '@/lib/store/useAuthStore';
import { searchDirectoryContactsRequest } from '../_requests';

/** Pausa tras la última tecla antes de consultar: una petición por palabra, no por letra. */
export const DIRECTORY_SEARCH_DEBOUNCE_MS = 300;

/**
 * Llave de la consulta, con la cuenta activa dentro: el Directorio de una cuenta personal y el de
 * una organización son distintos, y cambiar de cuenta no debe mostrar los resultados de la otra.
 *
 * @param accountId - Cuenta activa, o `null` si todavía no hay ninguna.
 * @param search - Fragmento ya recortado; vacío es el listado de recientes.
 * @returns La llave para `useQuery`.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * directoryContactSearchQueryKey('acc-1', 'garcia'); // ['directoryContactSearch', 'acc-1', 'garcia']
 * ```
 */
export function directoryContactSearchQueryKey(
  accountId: string | null,
  search: string,
) {
  return ['directoryContactSearch', accountId, search] as const;
}

/**
 * Busca en el Directorio de la cuenta activa por fragmento del nombre, los apellidos o el correo,
 * con una pausa entre teclas; sin texto, trae los contactos creados más recientemente.
 *
 * Con el buscador vacío consulta el listado inicial (los 15 más recientes, ya ordenados y
 * limitados por el backend); al escribir, busca en todo el Directorio; al borrar el texto vuelve
 * de inmediato al listado inicial, que React Query ya tiene en caché.
 *
 * @param search - Lo escrito en el buscador, tal cual.
 * @param enabled - Si se puede consultar; el modal lo apaga mientras está cerrado para no pedir
 *   el Directorio al cargar la página. Por omisión, `true`.
 * @returns La consulta de React Query y `term`, el fragmento ya recortado y con la pausa aplicada
 *   (vacío mientras se muestran los recientes).
 *
 * @throws Nada por sí mismo: un fallo llega como `query.isError`.
 *
 * @example
 * ```tsx
 * const { query, term } = useDirectoryContactSearch(input, open);
 * const title = term ? 'Resultados' : 'Recientes';
 * ```
 */
export function useDirectoryContactSearch(search: string, enabled = true) {
  const accountId = useAuthStore((state) => state.activeAccount?.id) ?? null;
  const [term, setTerm] = useState(search.trim());

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === '') {
      setTerm('');
      return;
    }
    const timeout = setTimeout(
      () => setTerm(trimmed),
      DIRECTORY_SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timeout);
  }, [search]);

  const query = useQuery({
    queryKey: directoryContactSearchQueryKey(accountId, term),
    queryFn: () => searchDirectoryContactsRequest(term),
    enabled,
  });

  return { query, term };
}
