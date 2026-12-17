'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  Archive,
  ArchiveRestore,
  FileDown,
  PenLine,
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
  /**
   * Ruta del detalle para firmar. Sólo llega cuando la firma pendiente es del usuario
   * (`participation` `requires_my_signature`); en cualquier otro caso el menú no ofrece "Firmar".
   */
  signHref?: string;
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
 * - **Firmar**: sólo si la firma pendiente es suya. Lleva al detalle, que es donde se firma.
 * - **Descargar**, **Ver participantes** y **Compartir**: cualquiera que vea el documento en la
 *   bandeja (el backend ya filtró por `DOCUMENT.READ_*`).
 * - **Archivar**: firmado por todos y con permiso de lectura (ver `ARCHIVE_DOCUMENT_PERMISSIONS`).
 * - **Recuperar**: sólo en el filtro "Archivados".
 *
 * Abrir el documento no está aquí: lo hace el enlace del nombre, y repetirlo en el menú sería
 * ofrecer dos caminos al mismo lugar. "Firmar" sí, porque dice qué se va a hacer al llegar.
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
  signHref,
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
      triggerClassName="size-9 cursor-pointer hover:bg-primary/10 hover:text-primary aria-expanded:bg-primary/10 aria-expanded:text-primary"
    >
      {signHref && (
        <>
          <DropdownMenuItem render={<Link href={signHref} />}>
            <PenLine className="size-4" />
            {t('sign')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuItem disabled={isDownloading} onClick={onDownload}>
        <FileDown className="size-4" />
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
