'use client';

import { ErrorAlert } from '@/components/ui/error-alert';
import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table';
import { DataTableCard } from '@/components/data-table/data-table-card';
import { DataTableHeader } from '@/components/data-table/data-table-header';
import {
  DataTableLoadingRows,
  DataTableStateRow,
} from '@/components/data-table/data-table-body-state';
import { DataTableDate } from '@/components/data-table/data-table-date';
import {
  EMPTY_DATE_PLACEHOLDER,
  formatActivityDate,
} from '@/lib/format-datetime';
import DocumentRowActions from './DocumentRowActions';
import DocumentStatusBadge from './DocumentStatusBadge';
import DocumentParticipantsDialog from './DocumentParticipantsDialog';
import ShareDocumentDialog from './ShareDocumentDialog';
import { useDownloadDocument } from '../_hooks/useDownloadDocument';
import { useArchiveCompletedDocument } from '../_hooks/useArchiveCompletedDocument';
import { useRestoreArchivedDocument } from '../_hooks/useRestoreArchivedDocument';
import DocumentFileName from './DocumentFileName';
import { usePermissions } from '@/lib/hooks/usePermissions';
import type { PermissionKey } from '@/lib/authorization/authorization.types';
import {
  DocumentParticipation,
  DocumentStatus,
  isFullySignedDocumentStatus,
  SignatureType,
} from '@/lib/enums/document';
import {
  DEFAULT_DOCUMENTS_PAGE_SIZE,
  DOCUMENTS_PAGE_SIZES,
  isDocumentsPageSize,
  lastDocumentsPage,
  type DocumentsPageSize,
} from '../_config/pagination';
import {
  documentsAriaSort,
  nextDocumentsSort,
  type DocumentSortField,
  type DocumentsSort,
} from '../_config/sorting';
import { DOCUMENTS_BASE_PATH } from '../_config/sections';
import {
  DEFAULT_VISIBLE_DOCUMENT_COLUMNS,
  documentTableLayout,
  normalizeVisibleDocumentColumns,
  type DocumentColumnId,
} from '../_config/columns';

export interface DocumentListItem {
  id: string;
  fileName: string;
  fileType: string;
  signers: string[];
  witnesses: string[];
  creator: string;
  /** RFC de quien creó el documento; null mientras no lo haya registrado en su perfil. */
  creatorRfc?: string | null;
  totalPages: number;
  status: DocumentStatus;
  /**
   * Tipo de firma con el que se firma el documento. Es una decisión del documento —el backend lo
   * copia igual a todos sus firmantes al crearlo— y lo resuelve el listado a partir de ellos.
   * Null en los documentos del endpoint antiguo, que nunca asignó tipo.
   */
  signatureType?: SignatureType | null;
  createdAt: string;
  /**
   * Momento en que el documento quedó firmado por TODOS sus firmantes; null mientras el flujo
   * sigue abierto (o si el backend todavía no lo informa, como en el endpoint antiguo).
   */
  signedAt?: string | null;
  /**
   * Último cambio registrado sobre el documento (`documents.updated_at`): alta, edición del
   * borrador, cada firma, aprobación, rechazo o cambio de estado. Columna "Última actividad".
   * Ausente en respuestas de un backend anterior: la columna muestra entonces `—`.
   */
  lastActivityAt?: string | null;
  /**
   * Qué papel juega en este documento el usuario en sesión. Lo calcula el backend por fila y es
   * personal: dos personas ven valores distintos para el mismo documento.
   *
   * Con la lista segmentada no hacía falta —la sección lo decía— y por eso puede faltar en los
   * datos de una respuesta anterior; la tabla lo trata entonces como "participante".
   */
  participation?: DocumentParticipation;
}

/**
 * Etiquetas cortas a propósito: la tabla ya es ancha y esta columna solo distingue entre los dos
 * tipos. Los nombres largos ("Firma Electrónica Avanzada (e.firma)") viven en el formulario de
 * creación, donde el usuario está eligiendo y necesita la descripción completa.
 */
const SIGNATURE_TYPE_LABELS: Record<SignatureType, string> = {
  [SignatureType.Simple]: 'Simple',
  [SignatureType.Fiel]: 'E.Firma',
  // Sólo para que el mapa siga cubriendo el enum: hoy ningún documento llega con este tipo.
  [SignatureType.BIOMETRIC]: 'Biométrica',
};

/**
 * Por qué este documento está en mi lista. Es la columna que sustituye a la sección: antes lo
 * decía la pantalla en la que uno estaba, y ahora tiene que decirlo cada fila.
 */
const PARTICIPATION_LABELS: Record<DocumentParticipation, string> = {
  [DocumentParticipation.RequiresMySignature]: 'Requiere tu firma',
  [DocumentParticipation.CreatedByMe]: 'Creado por ti',
  [DocumentParticipation.Participant]: 'Participas',
};

/**
 * Lo que muestra "Fecha de firma" cuando no hay fecha que mostrar: el documento todavía no está
 * firmado por todos, o el backend no la informó (endpoint antiguo, dato ilegible). Se lee mejor que
 * un guion en una columna que la mayoría de las veces está vacía. Va sin tooltip (ver
 * `DocumentDate`).
 */
const UNSIGNED_DATE_LABEL = 'No disponible';

/**
 * Consecutivo de un documento dentro del listado completo, contando desde 1.
 *
 * Es la columna "Índice" (historia "Ajustar columnas de la tabla de documentos"). El listado no
 * trae un folio propio del documento, y el cambio es sólo de frontend, así que el índice es la
 * posición de la fila en el orden que devuelve el backend, continua entre páginas: la primera
 * fila de la página 2 con 10 por página es la 11, no otra vez la 1.
 *
 * @param page - Página actual, desde 1.
 * @param pageSize - Documentos por página.
 * @param rowIndex - Posición de la fila dentro de la página, desde 0.
 * @returns El consecutivo de la fila en el listado.
 *
 * @throws Nada: es aritmética.
 *
 * @example
 * ```ts
 * documentRowIndex(2, 10, 0); // 11
 * documentRowIndex(1, 25, 4); // 5
 * ```
 */
export function documentRowIndex(
  page: number,
  pageSize: number,
  rowIndex: number,
): number {
  return (Math.max(page, 1) - 1) * pageSize + rowIndex + 1;
}

/**
 * Columnas fijas al desplazar la tabla en horizontal: "Documento" (y "#" si está visible, que va
 * antes) se quedan pegadas al borde izquierdo para que cada fila siga diciendo de qué documento
 * es. Sólo desde `sm`: en un teléfono, 276 px fijos dejarían para el resto de columnas apenas una
 * franja, y ahí conviene que todo se desplace junto.
 *
 * Una celda pegada tapa a las que pasan por debajo, así que necesita fondo opaco. El encabezado
 * usa `bg-muted/60` sobre la tarjeta: se reproduce el mismo color ya mezclado. Las filas copian
 * el resaltado de hover y el de menú abierto de `TableRow` (vía `group`) para no quedar blancas
 * en medio de una fila gris.
 */
const STICKY_COLUMN_CLASS = 'sm:sticky sm:z-[1]';
const STICKY_HEAD_CLASS = `${STICKY_COLUMN_CLASS} sm:bg-[color-mix(in_oklab,var(--muted)_60%,var(--card))]`;
const STICKY_CELL_CLASS = `${STICKY_COLUMN_CLASS} sm:bg-card sm:group-hover:bg-muted sm:group-has-aria-expanded:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]`;
/** Línea que separa la última columna fija de las que se desplazan por debajo. */
const STICKY_EDGE_CLASS = 'sm:shadow-[inset_-1px_0_0_var(--border)]';

/**
 * Clases de posición de una columna fija.
 *
 * "#" va en el borde; "Documento" a su derecha si "#" está visible (48 px, su ancho en
 * `DOCUMENT_COLUMNS`) o en el borde si no.
 *
 * @param columnId - Columna fija: `index` o `document`.
 * @param isIndexShown - Si la columna "#" está visible.
 * @returns Las clases de `left` y, para "Documento", la línea de separación.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * stickyColumnOffsetClass('document', true); // 'sm:left-12 sm:shadow-[…]'
 * ```
 */
function stickyColumnOffsetClass(
  columnId: 'index' | 'document',
  isIndexShown: boolean,
): string {
  if (columnId === 'index') return 'sm:left-0';
  return `${isIndexShown ? 'sm:left-12' : 'sm:left-0'} ${STICKY_EDGE_CLASS}`;
}

/** Id del contenedor de la tabla; las pestañas de la bandeja lo apuntan con `aria-controls`. */
export const DOCUMENTS_TABLE_ID = 'documents-table';

/** Lo que dice la tabla cuando la consulta respondió sin documentos. */
export const EMPTY_DOCUMENTS_MESSAGE = 'No hay documentos para mostrar.';

interface DocumentsTableProps {
  documents: DocumentListItem[];
  /** Página actual, desde 1. */
  page?: number;
  /**
   * `pagination.totalPages` del backend. Puede ser 0 (sin documentos): la tabla lo trata como
   * una sola página.
   */
  totalPages?: number;
  /** Recibe siempre una página dentro de `[1, totalPages]`: los botones no piden otra. */
  onPageChange?: (page: number) => void;
  /** Tamaño de página elegido; controla el selector "Documentos por página". */
  pageSize?: DocumentsPageSize;
  /** Cambio de tamaño de página. Ausente, el selector se muestra deshabilitado. */
  onPageSizeChange?: (pageSize: DocumentsPageSize) => void;
  /**
   * Orden elegido (ver `../_config/sorting`). Se resuelve en el servidor: la tabla sólo pinta el
   * estado de los encabezados y avisa los cambios.
   */
  sort?: DocumentsSort | null;
  /** Cambio de orden al pulsar un encabezado ordenable. Ausente, los encabezados no ordenan. */
  onSortChange?: (sort: DocumentsSort) => void;
  /**
   * La consulta todavía no tiene datos. Se dibuja un esqueleto dentro de la tarjeta en vez de una
   * tabla vacía, que se leería como "no hay documentos".
   */
  isLoading?: boolean;
  /** Mensaje si la consulta falló; tiene prioridad sobre la lista y sobre el estado vacío. */
  errorMessage?: string;
  /**
   * Lo que se muestra en lugar de las filas cuando la lista llega vacía. Ausente, se muestra
   * `EMPTY_DOCUMENTS_MESSAGE`. Nunca se pinta durante la carga ni con error: esos estados mandan.
   */
  emptyState?: React.ReactNode;
  /**
   * Si el menú de cada fila ofrece "Archivar". En `false` en la vista de archivados: todo lo que
   * hay ahí ya está archivado, y ofrecerlo otra vez sólo movería la fecha.
   */
  canArchiveRows?: boolean;
  /**
   * Si el menú de cada fila ofrece "Recuperar". Sólo en la vista de archivados, que es donde
   * están los documentos que se pueden devolver al listado.
   */
  canRestoreRows?: boolean;
  /**
   * Columnas que el usuario eligió ver (ver "Personalizar columnas"). Ausente, se muestran todas.
   * Se pintan siempre en el orden de la tabla, y la columna de acciones va siempre al final:
   * no es configurable.
   */
  visibleColumns?: readonly DocumentColumnId[];
}

/**
 * Permisos con los que se puede archivar: los mismos que dejan ver el documento, porque el
 * backend autoriza `POST /document/:id/archive` con `DOCUMENT + READ` y la misma Policy que el
 * detalle. Archivar sólo lo esconde de la bandeja de quien lo pide, así que no hace falta un
 * permiso más fuerte que el que ya lo pone en ella — y en ningún caso depende de quién lo creó.
 */
export const ARCHIVE_DOCUMENT_PERMISSIONS: readonly PermissionKey[] = [
  'DOCUMENT.READ_OWN',
  'DOCUMENT.READ_ORGANIZATION',
];

/**
 * Ruta del detalle de un documento.
 *
 * @param documentId - Id del documento.
 * @returns `/dashboard/documents/:id`.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * documentDetailHref('doc-1'); // '/dashboard/documents/doc-1'
 * ```
 */
export function documentDetailHref(documentId: string): string {
  return `${DOCUMENTS_BASE_PATH}/${documentId}`;
}

/**
 * Botón de ordenar dentro de un encabezado de columna.
 *
 * El nombre accesible es sólo el texto de la columna (los íconos van ocultos): el estado lo
 * anuncia el `aria-sort` del `th` que lo contiene, como en el patrón de tabla ordenable de
 * WAI-ARIA. El ícono cambia con el estado: doble flecha sin ordenar, flecha arriba ascendente y
 * flecha abajo descendente. Sin `onToggle` es texto plano.
 *
 * @param props.children - Texto del encabezado.
 * @param props.ariaSort - Estado de ESTA columna (`none` si se ordena por otra).
 * @param props.onToggle - Se llama al pulsar el botón.
 * @returns El botón del encabezado.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <TableHead aria-sort={ariaSort}>
 *   <SortableHeader ariaSort={ariaSort} onToggle={toggle}>Documento</SortableHeader>
 * </TableHead>
 * ```
 */
function SortableHeader({
  children,
  ariaSort,
  onToggle,
}: {
  children: React.ReactNode;
  ariaSort: 'none' | 'ascending' | 'descending';
  onToggle?: () => void;
}) {
  if (!onToggle) return <>{children}</>;
  const Icon =
    ariaSort === 'ascending'
      ? ArrowUp
      : ariaSort === 'descending'
        ? ArrowDown
        : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="-mx-1 flex items-center gap-1 rounded-sm px-1 select-none outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
      <Icon aria-hidden="true" className="size-3.5 text-muted-foreground" />
    </button>
  );
}

export default function DocumentsTable({
  documents,
  page = 1,
  totalPages = 1,
  onPageChange,
  pageSize = DEFAULT_DOCUMENTS_PAGE_SIZE,
  onPageSizeChange,
  sort = null,
  onSortChange,
  isLoading = false,
  errorMessage,
  emptyState,
  canArchiveRows = true,
  canRestoreRows = false,
  visibleColumns = DEFAULT_VISIBLE_DOCUMENT_COLUMNS,
}: DocumentsTableProps) {
  /** Normalizada para que "Documento" no pueda faltar aunque el llamador la omita. */
  const shownColumns = new Set(normalizeVisibleDocumentColumns(visibleColumns));
  const isShown = (columnId: DocumentColumnId) => shownColumns.has(columnId);
  const tableLayout = documentTableLayout(visibleColumns);
  const isIndexShown = isShown('index');
  const indexStickyClass = stickyColumnOffsetClass('index', isIndexShown);
  const documentStickyClass = stickyColumnOffsetClass('document', isIndexShown);
  /**
   * Columnas pintadas, más la de acciones. Lo usan las filas de carga, vacía y error para ocupar
   * todo el ancho con cualquier combinación de columnas visibles.
   */
  const columnCount = tableLayout.columns.length;
  const [shareDoc, setShareDoc] = useState<DocumentListItem | null>(null);
  const [participantsDoc, setParticipantsDoc] =
    useState<DocumentListItem | null>(null);
  /**
   * Props de un encabezado ordenable. El orden viaja al backend (ver `../_config/sorting`), así
   * que aplica al conjunto completo y no sólo a la página visible.
   */
  const sortableHeader = (field: DocumentSortField) => {
    const ariaSort = documentsAriaSort(sort, field);
    return {
      ariaSort,
      onToggle: onSortChange
        ? () => onSortChange(nextDocumentsSort(sort, field))
        : undefined,
    };
  };
  const nameHeader = sortableHeader('fileName');
  const activityHeader = sortableHeader('lastActivityAt');
  const downloadMutation = useDownloadDocument();
  const archiveMutation = useArchiveCompletedDocument();
  const restoreMutation = useRestoreArchivedDocument();
  const { canAny } = usePermissions();
  const canArchiveDocuments = canAny(ARCHIVE_DOCUMENT_PERMISSIONS);

  /**
   * Si hay página anterior o siguiente se deduce de dónde estamos: el endpoint unificado devuelve
   * `page` y `totalPages` y ya no manda `hasNextPage`/`hasPrevPage`. Eran dos campos que repetían
   * lo mismo, y dos fuentes para un mismo hecho terminan discrepando.
   */
  const lastPage = lastDocumentsPage(totalPages);
  const hasPrevPage = page > 1;
  const hasNextPage = page < lastPage;
  const canNavigate = Boolean(onPageChange);

  /**
   * Pide una página sólo si existe y es distinta de la actual: ningún botón puede sacar la tabla
   * del rango, aunque se pulse durante una carga o con un `totalPages` que acaba de cambiar.
   */
  function requestPage(nextPage: number) {
    const target = Math.min(Math.max(nextPage, 1), lastPage);
    if (target !== page) onPageChange?.(target);
  }
  /** Error primero, luego carga: con datos viejos y un error nuevo, lo que importa es el error. */
  const bodyState = errorMessage
    ? 'error'
    : isLoading
      ? 'loading'
      : documents.length === 0
        ? 'empty'
        : 'rows';
  const visibleDocuments = bodyState === 'rows' ? documents : [];

  return (
    <div className="flex-1 min-w-0">
      {/* La tabla vive dentro de una tarjeta blanca (`bg-card`) con borde y encabezado gris, y la
          paginación va en su pie (ver `DataTableCard`, que comparten Miembros y Roles). */}
      <DataTableCard data-slot="documents-table-card">
        {/*
          Una grilla explícita evita que una celda con texto largo (nombre, RFC o estatus) le
          quite espacio de forma impredecible a las demás. Se arma sólo con las columnas visibles:
          "Documento" no lleva ancho y absorbe el espacio libre. El ancho mínimo conserva columnas
          legibles; por debajo de él, el contenedor de `Table` ofrece desplazamiento horizontal.
          Ese contenedor es lo único que se desplaza (la pantalla no: ver `DashboardShell`), y
          recibe foco para que las flechas lo desplacen también desde el teclado. Encabezados y
          celdas viven en la misma tabla, así que se mueven juntos y no pierden la alineación.

          El encabezado no se fija al desplazar en vertical: un contenedor con `overflow-x: auto`
          también recorta en vertical, así que `sticky top-0` sólo se pegaría a él y no a la
          ventana. Fijarlo exigiría darle a la tabla una altura propia con su propio scroll
          vertical —dos barras anidadas y la paginación fuera de la vista—, y con 50 filas como
          máximo por página no compensa.
        */}
        <Table
          containerProps={{
            id: DOCUMENTS_TABLE_ID,
            tabIndex: 0,
            role: 'region',
            'aria-label': 'Tabla de documentos',
            className:
              'outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
          }}
          aria-busy={bodyState === 'loading' || undefined}
          style={{ minWidth: tableLayout.minWidth }}
          className="table-fixed [&_[data-slot=table-head]]:!h-12 [&_[data-slot=table-head]]:!px-4 [&_[data-slot=table-head]]:font-medium [&_[data-slot=table-head]]:text-muted-foreground [&_[data-slot=table-cell]]:!px-4 [&_[data-slot=table-cell]]:!py-4"
        >
          <colgroup>
            {tableLayout.columns.map((column) => (
              <col
                key={column.id}
                data-column={column.id}
                style={
                  column.width === null ? undefined : { width: column.width }
                }
              />
            ))}
          </colgroup>
          <DataTableHeader>
            {isShown('index') && (
              <TableHead className={`${STICKY_HEAD_CLASS} ${indexStickyClass}`}>
                {/* Se ve "#", que un lector de pantalla no lee de forma útil: se anuncia "Índice". */}
                <span aria-hidden="true">#</span>
                <span className="sr-only">Índice</span>
              </TableHead>
            )}
            {isShown('document') && (
              <TableHead
                aria-sort={onSortChange ? nameHeader.ariaSort : undefined}
                className={`${STICKY_HEAD_CLASS} ${documentStickyClass}`}
              >
                <SortableHeader {...nameHeader}>Documento</SortableHeader>
              </TableHead>
            )}
            {isShown('creator') && <TableHead>Creado por</TableHead>}
            {isShown('participation') && <TableHead>Participación</TableHead>}
            {isShown('status') && <TableHead>Estado</TableHead>}
            {isShown('lastActivityAt') && (
              <TableHead
                aria-sort={onSortChange ? activityHeader.ariaSort : undefined}
              >
                <SortableHeader {...activityHeader}>
                  Última actividad
                </SortableHeader>
              </TableHead>
            )}
            {isShown('createdAt') && <TableHead>Fecha de creación</TableHead>}
            {isShown('signedAt') && <TableHead>Fecha de firma</TableHead>}
            {isShown('signatureType') && <TableHead>Tipo de firma</TableHead>}
            <TableHead aria-label="Acciones" />
          </DataTableHeader>
          <TableBody>
            {bodyState === 'error' && (
              <DataTableStateRow
                columnCount={columnCount}
                className="text-destructive"
              >
                <ErrorAlert message={errorMessage} />
              </DataTableStateRow>
            )}
            {bodyState === 'loading' && (
              <DataTableLoadingRows
                columnCount={columnCount}
                label="Cargando documentos"
                rowSlot="documents-loading-row"
              />
            )}
            {bodyState === 'empty' && (
              <DataTableStateRow columnCount={columnCount}>
                {emptyState ?? EMPTY_DOCUMENTS_MESSAGE}
              </DataTableStateRow>
            )}
            {visibleDocuments.map((doc, rowIndex) => {
              const isDownloading =
                downloadMutation.isPending &&
                downloadMutation.variables === doc.id;
              const isArchiving =
                archiveMutation.isPending &&
                archiveMutation.variables === doc.id;
              /**
               * Sólo se archiva lo que ya está firmado por todos —con la certificación terminada o
               * no—, que es lo único que el backend deja archivar.
               *
               * Antes esta condición tenía una mitad más —la sección tenía que ser "Completados"—
               * porque la acción vivía únicamente en esa pantalla. Con la lista unificada ya no
               * hay sección que consultar: la misma tabla muestra a la vez lo pendiente y lo
               * firmado, así que el estatus de CADA documento es lo que decide sobre la fila.
               *
               * La otra mitad es el permiso de la cuenta activa (`ARCHIVE_DOCUMENT_PERMISSIONS`),
               * nunca quién creó el documento: un administrador que ve los documentos de toda la
               * organización puede archivar también los que no creó.
               */
              const canArchive =
                canArchiveRows &&
                canArchiveDocuments &&
                isFullySignedDocumentStatus(doc.status);
              /**
               * Recuperar pide el mismo permiso que archivar y no mira el estatus: todo lo que
               * aparece en "Archivados" se puede devolver al listado.
               */
              const canRestore = canRestoreRows && canArchiveDocuments;
              const isRestoring =
                restoreMutation.isPending &&
                restoreMutation.variables === doc.id;

              return (
                <TableRow
                  key={doc.id}
                  // La fila no es un control: el detalle se abre sólo desde el enlace del nombre,
                  // así que clicar en otra celda (una fecha, el estado) no navega. El resaltado de
                  // hover se queda como guía de lectura.
                  // `group`: las celdas fijas copian el resaltado de la fila (ver
                  // `STICKY_CELL_CLASS`).
                  className="group hover:bg-muted"
                >
                  {isShown('index') && (
                    <TableCell
                      className={`whitespace-nowrap tabular-nums text-muted-foreground ${STICKY_CELL_CLASS} ${indexStickyClass}`}
                    >
                      {documentRowIndex(page, pageSize, rowIndex)}
                    </TableCell>
                  )}
                  {/* El ancho lo decide el `colgroup`: el nombre se recorta dentro de él en una sola
                    línea y el completo va en el tooltip (ver `DocumentFileName`). "Documento" no se
                    puede ocultar (ver `../_config/columns`), así que el enlace al detalle siempre
                    está. Mientras la columna "Tipo de firma" está oculta —como en la vista
                    predeterminada—, el tipo se lee debajo del nombre. */}
                  {isShown('document') && (
                    <TableCell
                      className={`${STICKY_CELL_CLASS} ${documentStickyClass}`}
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <DocumentFileName
                          fileName={doc.fileName}
                          href={documentDetailHref(doc.id)}
                        />
                        {!isShown('signatureType') && doc.signatureType && (
                          <span className="truncate text-xs text-muted-foreground">
                            {SIGNATURE_TYPE_LABELS[doc.signatureType]}
                          </span>
                        )}
                      </div>
                    </TableCell>
                  )}
                  {isShown('creator') && (
                    <TableCell>
                      <div className="flex flex-col">
                        <span>{doc.creator}</span>
                        {doc.creatorRfc && (
                          <span className="text-xs text-muted-foreground">
                            RFC: {doc.creatorRfc}
                          </span>
                        )}
                      </div>
                    </TableCell>
                  )}
                  {isShown('participation') && (
                    <TableCell className="whitespace-nowrap">
                      {
                        PARTICIPATION_LABELS[
                          doc.participation ?? DocumentParticipation.Participant
                        ]
                      }
                    </TableCell>
                  )}
                  {isShown('status') && (
                    <TableCell>
                      <DocumentStatusBadge
                        status={doc.status}
                        participation={doc.participation}
                      />
                    </TableCell>
                  )}
                  {isShown('lastActivityAt') && (
                    <TableCell className="whitespace-nowrap">
                      <DataTableDate
                        date={doc.lastActivityAt}
                        format={(date) => formatActivityDate(date)}
                        emptyLabel={EMPTY_DATE_PLACEHOLDER}
                      />
                    </TableCell>
                  )}
                  {isShown('createdAt') && (
                    <TableCell className="whitespace-nowrap">
                      <DataTableDate date={doc.createdAt} />
                    </TableCell>
                  )}
                  {isShown('signedAt') && (
                    <TableCell className="whitespace-nowrap">
                      <DataTableDate
                        date={doc.signedAt}
                        emptyLabel={UNSIGNED_DATE_LABEL}
                      />
                    </TableCell>
                  )}
                  {isShown('signatureType') && (
                    <TableCell className="whitespace-nowrap">
                      {doc.signatureType ? (
                        SIGNATURE_TYPE_LABELS[doc.signatureType]
                      ) : (
                        // Documento anterior a que el tipo de firma se registrara: un guion dice
                        // "no se sabe", que es la verdad; suponer "Simple" sería inventar.
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <div className="flex items-center justify-end">
                      <DocumentRowActions
                        fileName={doc.fileName}
                        signHref={
                          doc.status === DocumentStatus.PendingSignature &&
                          doc.participation ===
                            DocumentParticipation.RequiresMySignature
                            ? documentDetailHref(doc.id)
                            : undefined
                        }
                        isDownloading={isDownloading}
                        onDownload={() => downloadMutation.mutate(doc.id)}
                        onViewParticipants={() => setParticipantsDoc(doc)}
                        onShare={() => setShareDoc(doc)}
                        onArchive={
                          canArchive
                            ? () => archiveMutation.mutate(doc.id)
                            : undefined
                        }
                        isArchiving={isArchiving}
                        onRestore={
                          canRestore
                            ? () => restoreMutation.mutate(doc.id)
                            : undefined
                        }
                        isRestoring={isRestoring}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <div
          data-slot="documents-table-pagination"
          // `flex-wrap`: en pantallas angostas los botones bajan bajo el selector en vez de
          // salirse de la tarjeta, que los recortaría (`overflow-hidden`).
          className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2"
        >
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span id="documents-page-size-label">Documentos por página</span>
            {/* Controlado: antes era un `defaultValue` sin manejador, así que cambiarlo no pedía
              otra cantidad de documentos. */}
            <Select
              value={String(pageSize)}
              onValueChange={(value) => {
                const nextPageSize = Number(value);
                if (isDocumentsPageSize(nextPageSize)) {
                  onPageSizeChange?.(nextPageSize);
                }
              }}
              disabled={!onPageSizeChange}
            >
              <SelectTrigger
                size="sm"
                className="w-16"
                aria-labelledby="documents-page-size-label"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENTS_PAGE_SIZES.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1 text-muted-foreground">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Primera página"
              disabled={!canNavigate || !hasPrevPage}
              onClick={() => requestPage(1)}
            >
              <ChevronsLeft className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Página anterior"
              disabled={!canNavigate || !hasPrevPage}
              onClick={() => requestPage(page - 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span
              data-slot="documents-table-page-indicator"
              aria-live="polite"
              className="px-2 text-sm"
            >
              <span className="font-medium text-primary">{page}</span>
              <span className="text-muted-foreground"> de {lastPage}</span>
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Página siguiente"
              disabled={!canNavigate || !hasNextPage}
              onClick={() => requestPage(page + 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Última página"
              disabled={!canNavigate || !hasNextPage}
              onClick={() => requestPage(lastPage)}
            >
              <ChevronsRight className="size-4" />
            </Button>
          </div>
        </div>
      </DataTableCard>

      <ShareDocumentDialog
        documentId={shareDoc?.id ?? null}
        fileName={shareDoc?.fileName}
        onOpenChange={(open) => !open && setShareDoc(null)}
      />

      <DocumentParticipantsDialog
        documentId={participantsDoc?.id ?? null}
        fileName={participantsDoc?.fileName}
        onOpenChange={(open) => !open && setParticipantsDoc(null)}
      />
    </div>
  );
}
