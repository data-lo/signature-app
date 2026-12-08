'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DocumentView } from '@/lib/enums/document';
import { useAuthStore } from '@/lib/store/useAuthStore';
import {
  isPersistableDocumentView,
  readDocumentsViewPreference,
  writeDocumentsViewPreference,
} from '@/lib/documents-view-preference';
import {
  DEFAULT_DOCUMENTS_FILTERS,
  type DocumentsFilters,
} from '../_config/filters';
import {
  clampDocumentsPage,
  DEFAULT_DOCUMENTS_PAGE_SIZE,
  type DocumentsPageSize,
} from '../_config/pagination';
import {
  DEFAULT_DOCUMENTS_SORT,
  type DocumentsSort,
} from '../_config/sorting';

const VALID_VIEWS = Object.values(DocumentView) as string[];

/**
 * Con qué pestaña y filtros abre la pantalla, a partir de `?view=`.
 *
 * Es lo que hace que las rutas viejas sigan significando algo. `/documents/completed` ya no
 * existe, pero redirige a `?view=completed` (ver `next.config.ts`), así que quien llegue por un
 * enlace guardado ve lo que iba a ver y no una lista genérica.
 *
 * `?view=created_by_me` (la vieja "Enviados para firma", y el enlace del aviso tras enviar un
 * documento) ya no es una pestaña: abre "Todos" con el filtro "Creados por mí" encendido, que
 * lista lo mismo y además se puede combinar con las pestañas.
 *
 * Un valor desconocido se ignora en vez de tratarse como error: viene de la barra de direcciones,
 * donde cualquiera puede escribir cualquier cosa, y no hay nada que un mensaje de error le
 * permitiría corregir a quien sólo quería ver sus documentos.
 *
 * @param view - Valor crudo de `?view=`, o `null` si no viene.
 * @returns Los filtros iniciales.
 *
 * @throws Nada: un valor desconocido devuelve los filtros por omisión.
 *
 * @example
 * ```ts
 * initialFilters('completed'); // { …, view: 'completed' }
 * initialFilters('created_by_me'); // { …, view: 'all', createdByMe: true }
 * ```
 */
export function initialFilters(view: string | null): DocumentsFilters {
  if (view === DocumentView.CreatedByMe) {
    return { ...DEFAULT_DOCUMENTS_FILTERS, createdByMe: true };
  }
  if (view && VALID_VIEWS.includes(view)) {
    return { ...DEFAULT_DOCUMENTS_FILTERS, view: view as DocumentView };
  }
  return DEFAULT_DOCUMENTS_FILTERS;
}

/**
 * Pestaña que indica la URL, si indica una.
 *
 * `?view=created_by_me` (enlace viejo) indica "Todos": el recorte que pedía es el filtro
 * `createdByMe`, que pone `initialFilters`.
 *
 * @param view - Valor crudo de `?view=`, o `null`.
 * @returns La pestaña indicada, o `null` si la URL no indica ninguna válida.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * viewFromUrl('completed'); // 'completed'
 * viewFromUrl('created_by_me'); // 'all'
 * viewFromUrl('inventado'); // null
 * ```
 */
export function viewFromUrl(view: string | null): DocumentView | null {
  if (view === DocumentView.CreatedByMe) return DocumentView.All;
  return isPersistableDocumentView(view) ? view : null;
}

/**
 * Página, tamaño de página y filtros del listado unificado.
 *
 * **Vuelve a la primera página** cuando cambia cualquier filtro (incluidas la pestaña y la
 * búsqueda), el orden, el tamaño de página o la cuenta activa. Sin eso, filtrar desde la página 3 puede dejar la lista vacía
 * aunque haya resultados —los nuevos criterios devuelven menos páginas— y parece que no se
 * encontró nada cuando lo que pasó es que se quedó fuera del rango. Con la cuenta pasa lo mismo:
 * la página 3 de una cuenta no tiene por qué existir en la otra.
 *
 * **Recuerda la pestaña por cuenta durante la sesión** (ver `documents-view-preference`). Con
 * cada cuenta activa nueva se resuelve qué pestaña mostrar, en este orden:
 *
 * 1. La que indica la URL (`?view=`), si es válida y todavía no se aplicó. Además queda guardada
 *    como la preferencia de esa cuenta.
 * 2. La guardada para esa cuenta.
 * 3. "Todos".
 *
 * Mientras no se resuelve, `isViewResolved` es `false` y la pantalla no consulta: sin esa espera
 * se pediría primero "Todos" y enseguida la pestaña recordada. La resolución corre en un efecto
 * —no en el render— porque `localStorage` no existe en el servidor y leerlo durante el render
 * descuadraría la hidratación. Cada cambio de pestaña posterior se guarda para la cuenta activa.
 * La búsqueda, los filtros y el orden nunca se guardan.
 *
 * **La página nunca sale del rango**: `goToPage` la acota con el `totalPages` conocido, y
 * `syncWithTotalPages` la corrige cuando un refetch trae menos páginas (p. ej. tras archivar o
 * cancelar el último documento de la última página).
 *
 * @returns La página, el tamaño, los filtros, el orden, si la pestaña ya está resuelta
 *   (`isViewResolved`) y las funciones para cambiarlos.
 *
 * @example
 * ```ts
 * const { page, pageSize, goToPage } = useDocumentsListState();
 * goToPage(page + 1, result.pagination.totalPages);
 * ```
 */
export function useDocumentsListState() {
  const searchParams = useSearchParams();
  const activeAccountId = useAuthStore((state) => state.activeAccount?.id);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState<DocumentsPageSize>(
    DEFAULT_DOCUMENTS_PAGE_SIZE,
  );
  /**
   * La cuenta para la que vale `page`. Se compara durante el render —y no en un efecto— para que
   * la consulta de la cuenta nueva ya salga con la página 1, sin una petición intermedia con la
   * página vieja.
   */
  const [pageAccountId, setPageAccountId] = useState(activeAccountId);
  if (pageAccountId !== activeAccountId) {
    setPageAccountId(activeAccountId);
    setPage(1);
  }
  const urlView = searchParams.get('view');
  /**
   * `?view=` da el estado inicial y después sólo vuelve a mandar si cambia a otra pestaña válida:
   * cambiar de pestaña en pantalla NO reescribe la URL. Mantenerlas sincronizadas haría que el
   * botón "atrás" del navegador deshiciera pestañas y filtros de uno en uno.
   */
  const [filters, setFilters] = useState<DocumentsFilters>(() =>
    initialFilters(urlView),
  );
  /** Cuenta para la que ya se resolvió la pestaña (ver la descripción del hook). */
  const [resolvedViewAccountId, setResolvedViewAccountId] = useState<
    string | null
  >(null);
  /** Última pestaña de la URL que ya se aplicó, para no imponerla otra vez al cambiar de cuenta. */
  const appliedUrlViewRef = useRef<DocumentView | null>(null);
  const isViewResolved =
    Boolean(activeAccountId) && resolvedViewAccountId === activeAccountId;

  useEffect(() => {
    if (!activeAccountId) return;
    const requestedByUrl = viewFromUrl(urlView);
    const isNewUrlView =
      requestedByUrl !== null && requestedByUrl !== appliedUrlViewRef.current;
    if (resolvedViewAccountId === activeAccountId && !isNewUrlView) return;

    let view: DocumentView;
    if (isNewUrlView) {
      view = requestedByUrl;
      appliedUrlViewRef.current = requestedByUrl;
    } else {
      view = readDocumentsViewPreference(activeAccountId) ?? DocumentView.All;
    }
    setFilters((current) =>
      current.view === view ? current : { ...current, view },
    );
    setPage(1);
    setResolvedViewAccountId(activeAccountId);
  }, [activeAccountId, urlView, resolvedViewAccountId]);

  /**
   * Guarda la pestaña de la cuenta activa, sólo una vez resuelta: antes, `filters.view` todavía
   * puede ser la de la cuenta anterior (o el "Todos" inicial) y se escribiría sobre la
   * preferencia de ésta.
   */
  useEffect(() => {
    if (!isViewResolved || !activeAccountId) return;
    writeDocumentsViewPreference(activeAccountId, filters.view);
  }, [isViewResolved, activeAccountId, filters.view]);
  /** Orden de la tabla. Vive aquí y no en la tabla porque viaja al backend (ver `useDocuments`). */
  const [sort, setSortState] = useState<DocumentsSort | null>(
    DEFAULT_DOCUMENTS_SORT,
  );

  /**
   * Aplica filtros nuevos y vuelve a la primera página.
   *
   * Acepta también una función sobre los filtros vigentes: la usa la búsqueda, que aplica lo
   * tecleado tras una pausa y para entonces los filtros pueden haber cambiado (p. ej. de
   * pestaña). Con un objeto armado antes de la pausa, aplicar la búsqueda devolvía la pestaña
   * anterior.
   *
   * @param next - Los filtros nuevos, o una función que los calcula a partir de los vigentes.
   */
  function handleFiltersChange(
    next: DocumentsFilters | ((current: DocumentsFilters) => DocumentsFilters),
  ) {
    setFilters(next);
    setPage(1);
  }

  /**
   * Cambia el orden y vuelve a la primera página: con otro orden, la página actual muestra otros
   * documentos, y lo esperable al ordenar es ver el principio de la lista.
   *
   * @param nextSort - Orden elegido en el encabezado de la tabla.
   */
  function setSort(nextSort: DocumentsSort) {
    setSortState(nextSort);
    setPage(1);
  }

  /**
   * Cambia de página sin salir del rango.
   *
   * @param nextPage - Página pedida por los controles.
   * @param totalPages - `pagination.totalPages` conocido.
   */
  function goToPage(nextPage: number, totalPages: number) {
    setPage(clampDocumentsPage(nextPage, totalPages));
  }

  /**
   * Cambia el tamaño de página y vuelve a la primera: con otro tamaño, la página actual apunta a
   * otros documentos (o a ninguno).
   *
   * @param nextPageSize - Tamaño elegido en el selector.
   */
  function setPageSize(nextPageSize: DocumentsPageSize) {
    setPageSizeState(nextPageSize);
    setPage(1);
  }

  /**
   * Corrige la página si la respuesta dice que ya no existe. Se llama durante el render con la
   * paginación de una respuesta definitiva, así que la corrección no llega a pintar un "no hay
   * documentos" falso.
   *
   * @param totalPages - `pagination.totalPages` de la respuesta.
   * @returns `true` si la página estaba fuera de rango y se corrigió.
   */
  function syncWithTotalPages(totalPages: number): boolean {
    const validPage = clampDocumentsPage(page, totalPages);
    if (validPage === page) return false;
    setPage(validPage);
    return true;
  }

  return {
    page,
    pageSize,
    filters,
    isViewResolved,
    sort,
    setSort,
    goToPage,
    setPageSize,
    syncWithTotalPages,
    handleFiltersChange,
  };
}
