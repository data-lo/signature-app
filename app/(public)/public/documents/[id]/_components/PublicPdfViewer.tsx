'use client';

import type { ReactNode } from 'react';
import LazyPdfPage from '@/components/pdf/LazyPdfPage';
import PdfDocumentViewer from '@/components/pdf/PdfDocumentViewer';

interface PublicPdfViewerProps {
  file: string;
  fileName?: string;
  /**
   * Capa opcional sobre cada página (p. ej. dónde va la firma, ver `SignaturePositionsLayer`). Se
   * dibuja dentro de un contenedor `relative` del tamaño de la página, así que sus porcentajes
   * siguen alineados con cualquier zoom.
   */
  renderPageOverlay?: (pageNumber: number) => ReactNode;
}

/**
 * Visor de la vista pública y de la firma de invitado. No importa nada del árbol autenticado
 * (`app/dashboard`): usa el visor común de `components/pdf/` (barra de página y zoom, páginas
 * diferidas, progreso y reintento), que es global y no pertenece a ningún árbol de rutas.
 *
 * @param props.file - URL pública o prefirmada del documento.
 * @param props.renderPageOverlay - Capa opcional sobre cada página.
 * @returns La barra de controles y el panel con las páginas del documento.
 *
 * @example
 * ```tsx
 * <PublicPdfViewer file={secureUrl} />
 * ```
 */
export default function PublicPdfViewer({
  file,
  fileName,
  renderPageOverlay,
}: PublicPdfViewerProps) {
  return (
    <PdfDocumentViewer
      file={file}
      fileName={fileName}
      renderPage={({ pageNumber, size, pageWidth, scrollRootRef }) => (
        <div key={pageNumber} className="relative shadow-xl">
          <LazyPdfPage
            pageNumber={pageNumber}
            width={pageWidth}
            size={size}
            scrollRootRef={scrollRootRef}
          />
          {renderPageOverlay?.(pageNumber)}
        </div>
      )}
    />
  );
}
