/**
 * Ordenamiento del listado de documentos: por nombre ("Documento") o por "Última actividad".
 *
 * **Se ordena en el servidor**, sobre el conjunto completo que dejan la pestaña, la búsqueda y los
 * filtros, antes de paginar. Antes el orden por nombre reordenaba sólo la página cargada: con 25
 * por página, "A–Z" mostraba los 25 de la página actual en orden alfabético, no los primeros 25
 * del listado. Con "Última actividad" eso sería engañoso —el documento con actividad más reciente
 * puede estar en otra página—, así que los dos órdenes viajan como `sortBy`/`sortDirection`.
 *
 * Sin orden elegido (`null`) no se manda nada y manda el orden por omisión del backend (fecha de
 * creación, más reciente primero).
 */

/** Columnas por las que se puede ordenar, con el valor de `sortBy` que espera el endpoint. */
export type DocumentSortField = 'fileName' | 'lastActivityAt';

export type DocumentSortDirection = 'asc' | 'desc';

/** Orden elegido por el usuario. */
export interface DocumentsSort {
  field: DocumentSortField;
  direction: DocumentSortDirection;
}

/** Estado con el que abre la tabla: sin orden elegido, el del backend. */
export const DEFAULT_DOCUMENTS_SORT: DocumentsSort | null = null;

/**
 * Dirección con la que arranca cada columna la primera vez que se pulsa: el nombre de A a Z y la
 * actividad de la más reciente a la más antigua, que es lo que se busca al ordenar por ella.
 */
const FIRST_DIRECTION: Record<DocumentSortField, DocumentSortDirection> = {
  fileName: 'asc',
  lastActivityAt: 'desc',
};

/**
 * Siguiente orden al pulsar el encabezado de una columna.
 *
 * Si la columna no era la ordenada, arranca con su dirección natural (ver `FIRST_DIRECTION`); si
 * ya lo era, invierte la dirección. Nunca vuelve a "sin orden".
 *
 * @param current - Orden actual, o `null` si no hay ninguno elegido.
 * @param field - Columna pulsada.
 * @returns El orden que corresponde tras la pulsación.
 *
 * @throws Nada: es una tabla de transiciones.
 *
 * @example
 * ```ts
 * nextDocumentsSort(null, 'lastActivityAt'); // { field: 'lastActivityAt', direction: 'desc' }
 * nextDocumentsSort({ field: 'fileName', direction: 'asc' }, 'fileName'); // { …, direction: 'desc' }
 * ```
 */
export function nextDocumentsSort(
  current: DocumentsSort | null,
  field: DocumentSortField,
): DocumentsSort {
  if (current?.field !== field) {
    return { field, direction: FIRST_DIRECTION[field] };
  }
  return { field, direction: current.direction === 'asc' ? 'desc' : 'asc' };
}

/**
 * Valor de `aria-sort` del encabezado de una columna.
 *
 * @param sort - Orden actual.
 * @param field - Columna del encabezado.
 * @returns `ascending`/`descending` si esa columna es la ordenada; `none` si no.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * documentsAriaSort({ field: 'fileName', direction: 'asc' }, 'fileName'); // 'ascending'
 * documentsAriaSort({ field: 'fileName', direction: 'asc' }, 'lastActivityAt'); // 'none'
 * ```
 */
export function documentsAriaSort(
  sort: DocumentsSort | null,
  field: DocumentSortField,
): 'none' | 'ascending' | 'descending' {
  if (sort?.field !== field) return 'none';
  return sort.direction === 'asc' ? 'ascending' : 'descending';
}

/**
 * Traduce el orden a los parámetros del endpoint.
 *
 * @param sort - Orden elegido, o `null`.
 * @returns `sortBy` y `sortDirection` (en mayúsculas, como los valida el DTO); vacío sin orden.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * buildDocumentsSortParams({ field: 'lastActivityAt', direction: 'desc' });
 * // { sortBy: 'lastActivityAt', sortDirection: 'DESC' }
 * buildDocumentsSortParams(null); // {}
 * ```
 */
export function buildDocumentsSortParams(
  sort: DocumentsSort | null,
): Record<string, string> {
  if (!sort) return {};
  return {
    sortBy: sort.field,
    sortDirection: sort.direction.toUpperCase(),
  };
}
