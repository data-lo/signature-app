'use client';

import { memo } from 'react';
import type { PageSizePt } from '@/lib/signature-geometry';
import PdfDocumentViewer from '@/components/pdf/PdfDocumentViewer';
import SignaturePageDropZone, {
  type PlacedBoxView,
} from './SignaturePageDropZone';

interface SignaturePlacementPdfPreviewProps {
  file: File;
  boxesByPage: Map<number, PlacedBoxView[]>;
  rejectedId: string | null;
  rejectionNonce: number;
  onDeleteBox: (collaboratorIndex: number, signatureId: string) => void;
  /**
   * Publica las páginas del documento hacia afuera (encabezado del acordeón y resumen de la
   * solicitud). Este componente ya parsea el PDF para renderizarlo, así que es el único lugar
   * donde ese dato existe sin volver a leer y decodificar el archivo.
   */
  onPageCountChange?: (pageCount: number) => void;
  /**
   * Tamaño en puntos de cada página. Se publican todas juntas en cuanto el PDF termina de
   * parsearse (ver `usePdfDocumentLoader`), no conforme se dibuja cada hoja: el visor sólo dibuja
   * las cercanas a lo visible, y el tamaño de una hoja todavía sin dibujar también hace falta.
   */
  onPageSize: (pageNumber: number, size: PageSizePt) => void;
  editable?: boolean;
}

/**
 * Visor de la ubicación de firmas: el visor común (`PdfDocumentViewer`, con su barra de página y
 * zoom) con una zona de suelta por página (ver historia "Ubicación de firmas por usuario").
 *
 * Con zoom la zona de suelta crece con la hoja: el drop se mide contra el rect real del nodo (ver
 * `computeDropRatio`) y las cajas se dibujan en porcentajes, así que siguen en el mismo lugar del
 * documento a cualquier escala.
 *
 * @param props.file - PDF local recién cargado por el usuario.
 * @param props.boxesByPage - Firmas ya colocadas, agrupadas por página.
 * @param props.rejectedId - Caja cuyo último arrastre se rechazó (para animarla).
 * @param props.rejectionNonce - Cambia en cada rechazo, para reiniciar la animación.
 * @param props.onDeleteBox - Quita una firma colocada.
 * @param props.onPageCountChange - Recibe el número de páginas al cargar el documento.
 * @param props.onPageSize - Recibe el tamaño de cada página al cargar el documento.
 * @returns La barra de controles y el panel con una zona de suelta por página.
 *
 * @example
 * ```tsx
 * <SignaturePlacementPdfPreview file={file} boxesByPage={boxes} rejectedId={null}
 *   rejectionNonce={0} onDeleteBox={remove} onPageSize={setSize} />
 * ```
 */
function SignaturePlacementPdfPreview({
  file,
  boxesByPage,
  rejectedId,
  rejectionNonce,
  onDeleteBox,
  onPageCountChange,
  onPageSize,
  editable = true,
}: SignaturePlacementPdfPreviewProps) {
  return (
    <PdfDocumentViewer
      file={file}
      onLoaded={({ numPages, pageSizes }) => {
        onPageCountChange?.(numPages);
        pageSizes.forEach((size, i) => onPageSize(i + 1, size));
      }}
      renderPage={({ pageNumber, size, pageWidth, scrollRootRef }) => (
        <SignaturePageDropZone
          key={pageNumber}
          pageNumber={pageNumber}
          pageWidth={pageWidth}
          pageSize={size}
          scrollRootRef={scrollRootRef}
          boxes={boxesByPage.get(pageNumber) ?? []}
          rejectedId={rejectedId}
          rejectionNonce={rejectionNonce}
          onDeleteBox={onDeleteBox}
          editable={editable}
        />
      )}
    />
  );
}

export default memo(SignaturePlacementPdfPreview);
