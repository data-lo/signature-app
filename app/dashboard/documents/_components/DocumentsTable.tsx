'use client';

import { useLocale, useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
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
import { useDocumentDetail } from '../[documentId]/_hooks/useDocumentDetail';
import DocumentFileName from './DocumentFileName';
import { usePermissions } from '@/lib/hooks/usePermissions';
import type { PermissionKey } from '@/lib/authorization/authorization.types';
import {
  DocumentParticipation,
  DocumentStatus,
  ParticipantRole,
  ParticipantStatus,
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
  /** Identificador fiscal de quien creó el documento (en México, el RFC). */
  creatorTaxId?: string | null;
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

function ApprovalRowAction({ documentId }: { documentId: string }) {
  const t = useTranslations('documents.rowActions');
  const { data } = useDocumentDetail(documentId);
  const canApprove = data?.status === DocumentStatus.PendingApproval &&
    data.myRole === ParticipantRole.Reviewer && data.myStatus === ParticipantStatus.Pending;

  if (!canApprove) return null;

  return (
    <Button size="sm" variant="secondary" nativeButton={false}
      className="border-[#b9c9e1] bg-[#f1f5fb] text-[#304f8c] hover:bg-[#e6eef9] hover:text-[#243f75] dark:bg-primary/15 dark:text-blue-200"
      render={<Link href={documentDetailHref(documentId)} />}>
      {t('approve')}
    </Button>
  );
}

/**
 * Etiquetas cortas a propósito: la tabla ya es ancha y esta columna solo distingue entre los dos
 * tipos. Los nombres largos ("Firma Electrónica Avanzada (e.firma)") viven en el formulario de
 * creación, donde el usuario está eligiendo y necesita la descripción completa.
 */
const SIGNATURE_TYPE_LABELS = {
  [SignatureType.Simple]: 'documents.signatureTypes.SIMPLE',
  [SignatureType.Fiel]: 'documents.signatureTypes.FIEL',
  // Sólo para que el mapa siga cubriendo el enum: hoy ningún documento llega con este tipo.
  [SignatureType.BIOMETRIC]: 'documents.signatureTypes.BIOMETRIC',
} as const;

/**
 * Por qué este documento está en mi lista. Es la columna que sustituye a la sección: antes lo
 * decía la pantalla en la que uno estaba, y ahora tiene que decirlo cada fila.
 */
const PARTICIPATION_LABELS = {
  [DocumentParticipation.RequiresMySignature]: 'documents.participation.requiresMySignature',
  [DocumentParticipation.CreatedByMe]: 'documents.participation.createdByMe',
  [DocumentParticipation.Participant]: 'documents.participation.participant',
} as const;

/**
 * Lo que muestra "Fecha de firma" cuando no hay fecha que mostrar: el documento todavía no está
 * firmado por todos, o el backend no la informó (endpoint antiguo, dato ilegible). Va sin tooltip.
 */
const UNSIGNED_DATE_LABEL = '-';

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

/** Id del contenedor de la tabla; las pestañas de la bandeja lo apuntan con `aria-controls`. */
export const DOCUMENTS_TABLE_ID = 'documents-table';

/** Lo que dice la tabla cuando la consulta respondió sin documentos. */
export const EMPTY_DOCUMENTS_MESSAGE = 'documents.table.empty';

interface DocumentsTableProps {
  toolbar?: React.ReactNode;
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
 * WAI-ARIA. El ícono cambia con el estado: flecha tenue sin ordenar, flecha arriba ascendente y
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
      : ArrowDown;
  return (
    <Button
      variant="ghost"
      size="sm"
      type="button"
      className="uppercase"
      onClick={onToggle}
    >
      {children}
      <Icon aria-hidden="true" className={ariaSort === 'none' ? 'size-3.5 opacity-40' : 'size-3.5 text-primary dark:text-blue-300'} />
    </Button>
  );
}

export default function DocumentsTable({
  toolbar,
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
  const t = useTranslations();
  const locale = useLocale();
  const formatActivity = (date: string | Date) =>
    formatActivityDate(date, undefined, undefined, locale);
  const shownColumns = new Set(normalizeVisibleDocumentColumns(visibleColumns));
  const isShown = (columnId: DocumentColumnId) => shownColumns.has(columnId);
  const tableLayout = documentTableLayout(visibleColumns);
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
      <DataTableCard data-slot="documents-table-card" className="rounded-[20px] shadow-none">
        {toolbar}
        {/*
          Una grilla explícita evita que una celda con texto largo (nombre o estatus) le
          quite espacio de forma impredecible a las demás. Se arma sólo con las columnas visibles:
          el nombre conserva su ancho y las demás columnas de datos comparten el espacio sobrante.
          El ancho mínimo conserva columnas
          legibles; por debajo de él, el contenedor de `Table` ofrece desplazamiento horizontal.
          Ese contenedor es lo único que se desplaza (la pantalla no: ver `DashboardShell`), y
          recibe foco para que las flechas lo desplacen también desde el teclado. Encabezados y
          celdas viven en la misma tabla, así que se mueven juntos y no pierden la alineación.

          El encabezado permanece visible dentro del área desplazable y la paginación queda
          fuera de ella.
        */}
        <Table
          containerProps={{
            id: DOCUMENTS_TABLE_ID,
            tabIndex: 0,
            role: 'region',
            'aria-label': t('documents.table.label'),
            className:
              'max-h-[80vh] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
          }}
          aria-busy={bodyState === 'loading' || undefined}
          style={{ minWidth: tableLayout.minWidth }}
          className="table-fixed border-t border-gray-100 text-base text-gray-600 dark:border-border dark:text-foreground
            [&_tr]:border-gray-100 dark:[&_tr]:border-border [&_thead]:bg-[#fafafa] dark:[&_thead]:bg-muted
            [&_th]:h-12 [&_th]:px-4 [&_th]:text-[13px] [&_th]:font-semibold [&_th]:uppercase! [&_th]:tracking-wide [&_th]:text-gray-500 dark:[&_th]:text-muted-foreground
            [&_td]:p-4 [&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5"
        >
          <colgroup>
            {tableLayout.columns.map((column) => (
              <col
                key={column.id}
                data-column={column.id}
                style={column.width === null ? undefined : { width: column.width }}
              />
            ))}
          </colgroup>
          <DataTableHeader>
            {isShown('index') && (
              <TableHead>
                {/* Se ve "#", que un lector de pantalla no lee de forma útil: se anuncia "Índice". */}
                <span aria-hidden="true">#</span>
                <span className="sr-only">{t('documents.columns.index')}</span>
              </TableHead>
            )}
            {isShown('document') && (
              <TableHead
                aria-sort={onSortChange ? nameHeader.ariaSort : undefined}
              >
                <SortableHeader {...nameHeader}>{t('documents.columns.document')}</SortableHeader>
              </TableHead>
            )}
            {isShown('participation') && <TableHead>{t('documents.columns.participation')}</TableHead>}
            {isShown('status') && <TableHead>{t('documents.columns.status')}</TableHead>}
            {isShown('lastActivityAt') && (
              <TableHead
                aria-sort={onSortChange ? activityHeader.ariaSort : undefined}
              >
                <SortableHeader {...activityHeader}>
                  {t('documents.columns.lastActivityAt')}
                </SortableHeader>
              </TableHead>
            )}
            {isShown('createdAt') && <TableHead>{t('documents.columns.createdAt')}</TableHead>}
            {isShown('signedAt') && <TableHead>{t('documents.columns.signedAt')}</TableHead>}
            <TableHead className="text-right">{t('common.table.actions')}</TableHead>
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
                label={t('documents.table.loading')}
                rowSlot="documents-loading-row"
              />
            )}
            {bodyState === 'empty' && (
              <DataTableStateRow columnCount={columnCount}>
                {emptyState ?? t(EMPTY_DOCUMENTS_MESSAGE)}
              </DataTableStateRow>
            )}
            {visibleDocuments.map((doc, rowIndex) => {
              const canSign =
                doc.status === DocumentStatus.PendingSignature &&
                doc.participation === DocumentParticipation.RequiresMySignature;
              const needsReview = doc.status === DocumentStatus.CertificationFailed;
              const creator = doc.creator?.trim();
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
                  className="bg-card hover:bg-[#fafbfc] has-aria-expanded:bg-[#fafbfc] dark:hover:bg-muted dark:has-aria-expanded:bg-muted"
                >
                  {isShown('index') && (
                    <TableCell
                      className="whitespace-nowrap tabular-nums text-muted-foreground"
                    >
                      {documentRowIndex(page, pageSize, rowIndex)}
                    </TableCell>
                  )}
                  {/* El ancho lo decide el `colgroup`: el nombre se recorta dentro de él en una sola
                    línea y el completo va en el tooltip (ver `DocumentFileName`). "Documento" no se
                    puede ocultar (ver `../_config/columns`), así que el enlace al detalle siempre
                    está. El tipo de firma y el creador se leen debajo del nombre. */}
                  {isShown('document') && (
                    <TableCell>
                      <div className="flex min-w-0 flex-col gap-1">
                        <DocumentFileName
                          fileName={doc.fileName}
                          href={documentDetailHref(doc.id)}
                        />
                        {(doc.signatureType || creator) && (
                          <span className="truncate text-sm text-muted-foreground" title={creator || undefined}>
                            {doc.signatureType && <span>{t(SIGNATURE_TYPE_LABELS[doc.signatureType])}</span>}
                            {doc.signatureType && creator && ' · '}
                            {creator && <span>{creator}</span>}
                          </span>
                        )}
                      </div>
                    </TableCell>
                  )}
                  {isShown('participation') && (
                    <TableCell className="whitespace-nowrap">
                      {t(
                        PARTICIPATION_LABELS[
                          doc.participation ?? DocumentParticipation.Participant
                        ],
                      )}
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
                        format={formatActivity}
                        emptyLabel={EMPTY_DATE_PLACEHOLDER}
                      />
                    </TableCell>
                  )}
                  {isShown('createdAt') && (
                    <TableCell className="whitespace-nowrap">
                      <DataTableDate date={doc.createdAt} format={formatActivity} />
                    </TableCell>
                  )}
                  {isShown('signedAt') && (
                    <TableCell className="whitespace-nowrap">
                      <DataTableDate
                        date={doc.signedAt}
                        format={formatActivity}
                        emptyLabel={UNSIGNED_DATE_LABEL}
                      />
                    </TableCell>
                  )}
                  <TableCell className="px-2!">
                    <div className="flex items-center justify-end gap-1.5 text-muted-foreground">
                      {canSign || needsReview ? (
                        <Button
                          size="sm"
                          nativeButton={false}
                          render={<Link href={documentDetailHref(doc.id)} />}
                          variant="secondary"
                          className={needsReview
                            ? 'border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 hover:text-red-700 focus-visible:ring-red-300 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300 dark:hover:border-red-700'
                            : 'border-[#b9c9e1] bg-[#f1f5fb] text-[#304f8c] hover:bg-[#e6eef9] hover:text-[#243f75] dark:bg-primary/15 dark:text-blue-200'}
                        >
                          {needsReview ? t('documents.rowActions.review') : t('documents.rowActions.sign')}
                        </Button>
                      ) : isFullySignedDocumentStatus(doc.status) ? (
                        <Button
                          iconOnly
                          isLoading={isDownloading}
                          variant="ghost"
                          size="sm"
                          aria-label={`${t('documents.rowActions.download')}: ${doc.fileName}`}
                          title={t('documents.rowActions.download')}
                          onClick={() => downloadMutation.mutate(doc.id)}
                        >
                          <Download aria-hidden="true" />
                        </Button>
                      ) : doc.status === DocumentStatus.PendingApproval && !canRestoreRows ? (
                        <ApprovalRowAction documentId={doc.id} />
                      ) : null}
                      <DocumentRowActions
                        fileName={doc.fileName}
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
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-5 py-3"
        >
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span id="documents-page-size-label">{t('documents.table.pageSize')}</span>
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
              iconOnly
              variant="ghost"
              size="sm"
              aria-label={t('documents.table.firstPage')}
              disabled={!canNavigate || !hasPrevPage}
              onClick={() => requestPage(1)}
            >
              <ChevronsLeft />
            </Button>
            <Button
              iconOnly
              variant="ghost"
              size="sm"
              aria-label={t('documents.table.previousPage')}
              disabled={!canNavigate || !hasPrevPage}
              onClick={() => requestPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <span
              data-slot="documents-table-page-indicator"
              aria-live="polite"
              className="px-2 text-sm"
            >
              <span className="font-medium text-primary">{page}</span>
              <span className="text-muted-foreground"> {t('documents.table.ofPages', { lastPage })}</span>
            </span>
            <Button
              iconOnly
              variant="ghost"
              size="sm"
              aria-label={t('documents.table.nextPage')}
              disabled={!canNavigate || !hasNextPage}
              onClick={() => requestPage(page + 1)}
            >
              <ChevronRight />
            </Button>
            <Button
              iconOnly
              variant="ghost"
              size="sm"
              aria-label={t('documents.table.lastPage')}
              disabled={!canNavigate || !hasNextPage}
              onClick={() => requestPage(lastPage)}
            >
              <ChevronsRight />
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
        signatureType={participantsDoc?.signatureType}
        onOpenChange={(open) => !open && setParticipantsDoc(null)}
      />
    </div>
  );
}
