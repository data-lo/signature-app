'use client';

import { useQuery } from '@tanstack/react-query';

import { getPublicDocumentRequest } from '../../public/documents/[id]/_requests';

/**
 * Información pública del documento que acaba de verificarse: la misma consulta y la misma llave
 * de caché que la vista pública (`usePublicDocument`), así que `/verify` y `/public/documents/:id`
 * muestran exactamente los mismos datos.
 *
 * Se usa `GET /document/public/:id` en vez de ampliar la respuesta de la verificación: ese recurso
 * ya es público y ya decide qué publicar según el estatus del documento, así que se respetan las
 * mismas reglas de acceso sin repetirlas en otro endpoint.
 *
 * @param documentId - Documento vinculado al archivo verificado, o `null` si no hay (la consulta
 *   no corre).
 * @returns La consulta de React Query con la vista pública del documento.
 *
 * @example
 * ```ts
 * const { data, isPending, isError } = useVerifiedDocumentDetails(result.document?.id ?? null);
 * ```
 */
export function useVerifiedDocumentDetails(documentId: string | null) {
  return useQuery({
    queryKey: ['publicDocument', documentId],
    queryFn: () => getPublicDocumentRequest(documentId as string),
    enabled: !!documentId,
    retry: false,
  });
}
