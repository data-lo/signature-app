'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { useAuthStore } from '@/lib/store/useAuthStore';
import DocumentsTable, { DOCUMENTS_TABLE_ID } from './DocumentsTable';
import DocumentsViewTabs from './DocumentsViewTabs';
import DocumentsFilterButton from './DocumentsFilterButton';
import DocumentsFilterChips from './DocumentsFilterChips';
import DocumentsColumnsMenu from './DocumentsColumnsMenu';
import { useDocuments } from '../_hooks/useDocuments';
import { useDocumentColumnsPreference } from '../_hooks/useDocumentColumnsPreference';
import { useDocumentsListState } from '../_hooks/useDocumentsListState';
import { activeFilterChips, type DocumentsFilters } from '../_config/filters';
import { DOCUMENTS_SECTIONS } from '../_config/sections';

/** Lo que dice la tabla si la consulta del listado falla. */
export const DOCUMENTS_LOAD_ERROR_MESSAGE =
  'No se pudieron cargar los documentos. Intenta de nuevo más tarde.';

/**
 * Cuánto se espera tras la última tecla antes de consultar.
 *
 * Sin esta pausa, escribir "contrato" son ocho peticiones de las que siete se descartan; con ella
 * es una. Corto a propósito: por encima de medio segundo la lista se siente trabada.
 */
const SEARCH_DEBOUNCE_MS = 300;

/** Antetítulo de la bandeja en la cuenta personal. */
export const PERSONAL_SPACE_LABEL = 'Mi espacio';

/** Texto bajo el título de la bandeja. */
export const DOCUMENTS_PAGE_DESCRIPTION =
  'Administra y firma tus documentos en un solo lugar.';

/**
 * Antetítulo de la bandeja: en qué cuenta se está mirando.
 *
 * La lista depende de la cuenta activa (ver `useDocuments`), así que decirlo encima del título
 * evita que alguien busque en su organización un documento que vive en su espacio personal.
 *
 * @returns "Mi espacio" en la cuenta personal; el nombre corto de la organización en una de
 *   organización; `null` mientras no se conoce la cuenta activa o su nombre.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * const eyebrow = useActiveAccountEyebrow(); // 'Mi espacio' | 'Acme' | null
 * ```
 */
function useActiveAccountEyebrow(): string | null {
  return useAuthStore((state) => {
    const active = state.activeAccount;
    if (!active) return null;
    if (active.accountType === 'PERSONAL') return PERSONAL_SPACE_LABEL;
    const entry = state.accountsList.find((account) => account.id === active.id);
    return entry?.organizationDisplayName ?? entry?.organizationName ?? null;
  });
}

/**
 * Estado vacío del filtro "Archivados": dice por qué no hay nada y cómo volver a lo activo.
 *
 * Distingue dos vacíos que no significan lo mismo. Sin ningún otro filtro ni búsqueda, el usuario
 * simplemente no ha archivado nada, y se le explica cómo se archiva. Con otros filtros, puede que
 * sí tenga archivados y sea la combinación la que no encuentra ninguno: decirle "no tienes
 * archivados" ahí sería falso.
 *
 * @param props.filters - Filtros aplicados, con `archived` encendido.
 * @param props.onShowActive - Apaga el filtro de archivados y conserva el resto.
 * @returns El mensaje y el botón para volver a los documentos activos.
 *
 * @example
 * ```tsx
 * <ArchivedEmptyState filters={filters} onShowActive={() => …} />
 * ```
 */
function ArchivedEmptyState({
  filters,
  onShowActive,
}: {
  filters: DocumentsFilters;
  onShowActive: () => void;
}) {
  const hasOtherCriteria =
    activeFilterChips(filters).length > 1 || filters.search !== '';

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">
          {hasOtherCriteria
            ? 'Ningún documento archivado coincide con la búsqueda o los filtros'
            : 'No tienes documentos archivados'}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasOtherCriteria
            ? 'Prueba con otros criterios o vuelve a tus documentos activos.'
            : 'Archiva un documento firmado desde su menú de acciones para encontrarlo aquí.'}
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onShowActive}>
        Ver documentos activos
      </Button>
    </div>
  );
}

/**
 * La bandeja de documentos: una sola lista con pestañas, búsqueda, filtros y columnas
 * configurables.
 *
 * Sustituye a "Por firmar", "Enviados para firma" y "Completados", que eran tres rutas con la
 * misma tabla y distinta consulta. Lo que antes era la sección ahora es la pestaña (`view`), y se
 * combina con la búsqueda y con los filtros del panel: cambiar de pestaña conserva lo que se
 * buscaba y lo que se había filtrado.
 *
 * El detalle se abre desde el enlace del nombre de cada documento (no desde la fila), y el alta
 * desde "Solicitar firma".
 *
 * @returns La pantalla de Documentos.
 *
 * @throws Nada: los errores de la consulta se muestran dentro de la tabla.
 *
 * @example
 * ```tsx
 * <Suspense><DocumentsView /></Suspense>
 * ```
 */
export default function DocumentsView() {
  const eyebrow = useActiveAccountEyebrow();
  const {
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
  } = useDocumentsListState();
  const columnsPreference = useDocumentColumnsPreference();

  /**
   * Lo tecleado se guarda aparte de los filtros y sólo baja a ellos tras la pausa. Si el input
   * leyera de `filters.search`, cada tecla dispararía consulta y re-render, y el cursor
   * competiría con la respuesta que va llegando.
   */
  const [searchInput, setSearchInput] = useState(filters.search);

  useEffect(() => {
    if (searchInput === filters.search) return;

    const timeout = setTimeout(
      // Sobre los filtros VIGENTES al vencer la pausa, no los de cuando se tecleó: si entretanto
      // se cambió de pestaña o de filtro, una copia vieja los deshacía.
      () =>
        handleFiltersChange((current) => ({ ...current, search: searchInput })),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timeout);
    // `handleFiltersChange` no va en las dependencias: incluirlo reprogramaría la pausa en cada
    // render. La comparación de arriba es la que corta el ciclo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, filters.search]);

  const documentsQuery = useDocuments({
    filters,
    sort,
    page,
    limit: pageSize,
    // Se espera a saber qué pestaña recordar para esta cuenta: así no se pide "Todos" de paso.
    enabled: isViewResolved,
  });
  const result = documentsQuery.data;
  /**
   * Respuesta de la página anterior, conservada mientras llega la pedida (ver `useDocuments`).
   * Sirve para que los controles sepan cuántas páginas hay; sus filas no se pintan.
   */
  const isShowingPreviousPage = documentsQuery.isPlaceholderData;
  /**
   * Con una respuesta definitiva, la página se corrige si ya no existe: pasa al archivar o
   * cancelar el último documento de la última página, cuando el refetch trae una página menos.
   * Mientras se corrige se muestra la carga, no un "no hay documentos" falso.
   */
  const isCorrectingPage =
    result !== undefined &&
    !isShowingPreviousPage &&
    syncWithTotalPages(result.pagination.totalPages);
  const knownTotalPages = result?.pagination.totalPages ?? 1;

  return (
    <PageContainer>
      {/* Única puerta de entrada al alta desde la navegación: dejó de ser una entrada del
        sidebar, así que se ofrece acá, sobre la bandeja a la que el documento nuevo va a
        parar. La ruta es la misma de siempre y sigue abriéndose por URL directa. */}
      <header
        data-slot="documents-page-header"
        className="mb-8 flex flex-wrap items-start justify-between gap-4"
      >
        <div className="flex min-w-0 flex-col gap-2">
          {eyebrow && (
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase dark:text-blue-300">
              {eyebrow}
            </p>
          )}
          <h1 className="text-3xl font-bold tracking-tight text-[#202733] dark:text-foreground">
            {DOCUMENTS_SECTIONS.list.label}
          </h1>
          <p className="text-[15px] text-[#68717c] dark:text-muted-foreground">
            {DOCUMENTS_PAGE_DESCRIPTION}
          </p>
        </div>
        <Button
          size="lg"
          className="h-11 px-5 text-[15px] font-semibold"
          nativeButton={false}
          render={<Link href={DOCUMENTS_SECTIONS.create.href} />}
        >
          <Plus />
          {DOCUMENTS_SECTIONS.create.label}
        </Button>
      </header>

      <DocumentsViewTabs
        value={filters.view}
        onChange={(view) => handleFiltersChange({ ...filters, view })}
        controlsId={DOCUMENTS_TABLE_ID}
      />

      {/* En pantallas angostas el buscador ocupa su propia línea y "Filtros" y "Columnas" bajan
        debajo, en vez de apretarlo hasta lo ilegible o salirse por la derecha. */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-full sm:basis-0">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-11 bg-card pl-8"
            type="search"
            aria-label="Buscar por documento o participante"
            placeholder="Buscar por documento o participante"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <DocumentsFilterButton
          filters={filters}
          onChange={handleFiltersChange}
        />
        <DocumentsColumnsMenu
          visibleColumns={columnsPreference.visibleColumns}
          onColumnVisibilityChange={columnsPreference.setColumnVisibility}
          onReset={columnsPreference.resetColumns}
          isDefault={columnsPreference.isDefault}
        />
      </div>

      <DocumentsFilterChips filters={filters} onChange={handleFiltersChange} />

      <DocumentsTable
        documents={
          isShowingPreviousPage || isCorrectingPage ? [] : (result?.items ?? [])
        }
        // La página pedida y no la de la respuesta: mientras carga, el indicador ya dice a dónde
        // se va, y los botones se calculan desde ahí.
        page={page}
        totalPages={knownTotalPages}
        onPageChange={(nextPage) => goToPage(nextPage, knownTotalPages)}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        sort={sort}
        onSortChange={setSort}
        // `isPending` y no `isLoading`: también cubre la espera a la cuenta activa (la consulta
        // está deshabilitada hasta entonces) y cada cambio de filtro, cuenta o tamaño, que
        // estrena `queryKey` sin datos. Al pasar de página la consulta tiene el placeholder de la
        // anterior, que tampoco es un resultado definitivo; y mientras se corrige una página
        // fuera de rango, la respuesta vacía tampoco lo es.
        isLoading={
          documentsQuery.isPending || isShowingPreviousPage || isCorrectingPage
        }
        errorMessage={
          documentsQuery.isError ? DOCUMENTS_LOAD_ERROR_MESSAGE : undefined
        }
        canArchiveRows={!filters.archived}
        canRestoreRows={filters.archived}
        visibleColumns={columnsPreference.visibleColumns}
        emptyState={
          // Sólo con respuesta: mientras carga, la lista también llega vacía.
          documentsQuery.isSuccess && filters.archived ? (
            <ArchivedEmptyState
              filters={filters}
              onShowActive={() =>
                handleFiltersChange({ ...filters, archived: false })
              }
            />
          ) : undefined
        }
      />
    </PageContainer>
  );
}
