'use client';

import { useTranslations } from 'next-intl';
import {
  Archive,
  ArchiveRestore,
  Download,
  Share2,
  Users,
} from 'lucide-react';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { DataTableRowActions } from '@/components/data-table/data-table-row-actions';

interface DocumentRowActionsProps {
  /** Nombre del documento: completa el nombre accesible del disparador. */
  fileName: string;
  /** true mientras se resuelve la URL de descarga de ESTE documento (no de otro de la lista). */
  isDownloading?: boolean;
  onDownload: () => void;
  /** Abre el modal con las personas involucradas en el documento, agrupadas por rol. */
  onViewParticipants: () => void;
  onShare: () => void;
  /**
   * Archiva el documento para el usuario en sesión. Ausente cuando la acción no corresponde —otra
   * sección, o un documento que todavía no está firmado por todos—: entonces el menú ni la
   * menciona, en vez de mostrarla deshabilitada. Una opción apagada invita a preguntarse qué
   * falta para encenderla, y aquí la respuesta sería "estar en otra pantalla".
   */
  onArchive?: () => void;
  /** true mientras se archiva ESTE documento (no otro de la lista). */
  isArchiving?: boolean;
  /**
   * Devuelve el documento archivado al listado del usuario. Sólo llega en la vista "Archivados",
   * que es donde "Archivar" no aparece: las dos acciones nunca se ofrecen juntas.
   */
  onRestore?: () => void;
  /** true mientras se recupera ESTE documento (no otro de la lista). */
  isRestoring?: boolean;
}

/**
 * Menú `⋯` de cada fila de la bandeja.
 *
 * Ofrece sólo lo que el usuario puede hacer con ESE documento en su estado actual; lo que no
 * corresponde no aparece (en vez de aparecer deshabilitado):
 *
 * - **Descargar**, **Ver participantes** y **Compartir**: cualquiera que vea el documento en la
 *   bandeja (el backend ya filtró por `DOCUMENT.READ_*`).
 * - **Archivar**: firmado por todos y con permiso de lectura (ver `ARCHIVE_DOCUMENT_PERMISSIONS`).
 * - **Recuperar**: sólo en el filtro "Archivados".
 *
 * El nombre abre el detalle y la acción de firmar se ofrece directamente en la fila.
 *
 * El disparador y el contenedor son los de `DataTableRowActions` (accesible por teclado: Tab
 * hasta el botón, Enter/Espacio o flecha abajo para abrir, flechas para recorrer, Escape para
 * cerrar), con tres puntos verticales y sin borde.
 *
 * @param props - Ver `DocumentRowActionsProps`.
 * @returns El menú de la fila.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <DocumentRowActions fileName="Contrato.pdf" onDownload={…} onViewParticipants={…} onShare={…} />
 * ```
 */
export default function DocumentRowActions({
  fileName,
  isDownloading = false,
  onDownload,
  onViewParticipants,
  onShare,
  onArchive,
  isArchiving = false,
  onRestore,
  isRestoring = false,
}: DocumentRowActionsProps) {
  const t = useTranslations('documents.rowActions');
  return (
    <DataTableRowActions
      label={t('label', { fileName })}
      contentClassName="w-56 rounded-2xl p-1.5 text-gray-700 shadow-lg dark:text-foreground [&_[role=menuitem]]:h-10 [&_[role=menuitem]]:gap-3 [&_[role=menuitem]]:rounded-lg [&_[role=menuitem]]:px-3 [&_svg]:text-muted-foreground [&_svg]:stroke-[1.6]"
    >
      <DropdownMenuItem disabled={isDownloading} onClick={onDownload}>
        <Download className="size-4" />
        {isDownloading ? t('downloading') : t('download')}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onViewParticipants}>
        <Users className="size-4" />
        {t('viewParticipants')}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onShare}>
        <Share2 className="size-4" />
        {t('share')}
      </DropdownMenuItem>
      {/* Van al final y separadas del resto por su efecto: las de arriba consultan o copian
          el documento, éstas lo mueven entre el listado y los archivados. Archivar se deshace
          con "Recuperar", desde el filtro "Archivados". */}
      {(onArchive || onRestore) && <DropdownMenuSeparator />}
      {onArchive && (
        <DropdownMenuItem disabled={isArchiving} onClick={onArchive}>
          <Archive className="size-4" />
          {isArchiving ? t('archiving') : t('archive')}
        </DropdownMenuItem>
      )}
      {onRestore && (
        <DropdownMenuItem disabled={isRestoring} onClick={onRestore}>
          <ArchiveRestore className="size-4" />
          {isRestoring ? t('restoring') : t('restore')}
        </DropdownMenuItem>
      )}
    </DataTableRowActions>
  );
}
