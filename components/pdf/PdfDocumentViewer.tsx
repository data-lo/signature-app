'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Document } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
// Configura el worker de PDF.js desde el propio origen (ver lib/pdf-worker.ts).
import '@/lib/pdf-worker';
import type { PageSizePt } from '@/lib/signature-geometry';
import LazyPdfPage from './LazyPdfPage';
import { PdfLoadErrorMessage, PdfLoadingMessage } from './PdfDocumentStatus';
import type { PdfViewerToolbarProps } from './PdfViewerToolbar';
import DocumentViewerToolbar from './DocumentViewerToolbar';
import {
  usePdfDocumentLoader,
  type PdfDocumentLoaded,
} from './use-pdf-document-loader';
import { usePdfViewerControls } from './use-pdf-viewer-controls';

/** Lo que cada visor necesita para dibujar una hoja (y lo que le ponga encima). */
export interface PdfViewerPageRenderArgs {
  pageNumber: number;
  pageCount: number;
  size: PageSizePt;
  /** Ancho de render con el zoom aplicado. */
  pageWidth: number;
  scrollRootRef: RefObject<HTMLElement | null>;
}

interface PdfDocumentViewerProps {
  /** URL (prefirmada o pública) o archivo local recién elegido. */
  file: string | File;
  fileName?: string;
  /**
   * Qué hace "Reintentar" tras un error. Por omisión vuelve a pedir el mismo archivo; el detalle
   * del documento pasa una función que pide una URL prefirmada nueva (la anterior pudo vencer).
   */
  onRetry?: () => void;
  /** Recibe el número de páginas y sus tamaños en cuanto el PDF termina de parsearse. */
  onLoaded?: (loaded: PdfDocumentLoaded) => void;
  /**
   * Dibuja una hoja. Debe usar `LazyPdfPage` con el `pageWidth` recibido y envolverla en un
   * contenedor `relative` del ancho de la hoja si pone marcas encima (en porcentajes, así siguen
   * alineadas con cualquier zoom). Por omisión, la hoja sola con sombra.
   */
  renderPage?: (args: PdfViewerPageRenderArgs) => ReactNode;
  renderToolbar?: (props: PdfViewerToolbarProps) => ReactNode;
  abovePages?: ReactNode;
  requestedPage?: { pageNumber: number } | null;
}

function renderPlainPage({
  pageNumber,
  size,
  pageWidth,
  scrollRootRef,
}: PdfViewerPageRenderArgs) {
  return (
    <div key={pageNumber} className="relative shadow-xl">
      <LazyPdfPage
        pageNumber={pageNumber}
        width={pageWidth}
        size={size}
        scrollRootRef={scrollRootRef}
      />
    </div>
  );
}

/**
 * Visor de PDF común a todas las pantallas: barra de página y zoom (`PdfViewerToolbar`), panel con
 * scroll vertical y horizontal, hojas diferidas (`LazyPdfPage`), progreso de carga y reintento.
 *
 * Antes cada pantalla copiaba el `<Document>`, el `ResizeObserver` y los estados de carga; ahora
 * cada una sólo decide cómo dibujar una hoja (`renderPage`): con marcas de firma, con zona de
 * suelta o sola.
 *
 * El contenido es `w-max min-w-full`: centrado mientras cabe y, con zoom o en pantallas angostas,
 * más ancho que el panel, que entonces hace scroll horizontal sin recortar el borde izquierdo (lo
 * que pasaría con un flex centrado que desborda).
 *
 * @param props.file - Documento a mostrar.
 * @param props.onRetry - Acción de "Reintentar" tras un error.
 * @param props.onLoaded - Recibe páginas y tamaños al cargar.
 * @param props.renderPage - Dibuja una hoja.
 * @returns La barra y el panel con las hojas, o el error con su botón de reintento.
 *
 * @example
 * ```tsx
 * <PdfDocumentViewer file={url} renderPage={({ pageNumber, ...page }) => (
 *   <div key={pageNumber} className="relative shadow-xl">
 *     <LazyPdfPage pageNumber={pageNumber} width={page.pageWidth} size={page.size}
 *       scrollRootRef={page.scrollRootRef} />
 *     <Marks page={pageNumber} />
 *   </div>
 * )} />
 * ```
 */
export default function PdfDocumentViewer({
  file,
  fileName,
  onRetry,
  onLoaded,
  renderPage = renderPlainPage,
  renderToolbar,
  abovePages,
  requestedPage,
}: PdfDocumentViewerProps) {
  const t = useTranslations('common.pdf');
  const loader = usePdfDocumentLoader(file, onLoaded);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageCount = loader.pageSizes?.length ?? null;
  const controls = usePdfViewerControls(scrollRef, pageCount);
  const { goToPage } = controls;
  useEffect(() => {
    if (requestedPage) goToPage(requestedPage.pageNumber);
  }, [requestedPage, goToPage]);

  const toolbarProps: PdfViewerToolbarProps = {
    currentPage: controls.currentPage,
    pageCount,
    onPageChange: goToPage,
    zoom: controls.zoom,
    canZoomIn: controls.canZoomIn,
    canZoomOut: controls.canZoomOut,
    isFitWidth: controls.isFitWidth,
    onZoomIn: controls.zoomIn,
    onZoomOut: controls.zoomOut,
    onFitWidth: controls.fitWidth,
  };

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-col bg-muted">
      {!loader.hasError && loader.pageSizes !== null && (renderToolbar ? renderToolbar(toolbarProps) : <DocumentViewerToolbar {...toolbarProps} fileName={fileName ?? (typeof file === 'string' ? undefined : file.name)} />)}
      {!loader.hasError && loader.pageSizes !== null && abovePages}
      {!loader.hasError && loader.pageSizes === null && (
        <div className="absolute inset-0 flex items-center justify-center">
          <PdfLoadingMessage progress={loader.progress} />
        </div>
      )}
      <div
        ref={scrollRef}
        role="region"
        aria-label={t('region')}
        // Enfocable para desplazarse con las flechas del teclado sin hacer clic en la hoja.
        tabIndex={0}
        className="min-h-0 min-w-0 flex-1 overflow-auto [scrollbar-gutter:stable] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        {loader.hasError ? (
          <div className="flex justify-center">
            <PdfLoadErrorMessage onRetry={onRetry ?? loader.retry} />
          </div>
        ) : (
          <div className="flex w-max min-w-full flex-col items-center px-6 py-6">
            <Document
              key={loader.attempt}
              // react-pdf envuelve las hojas en su propio div: la separación va en él.
              className="flex flex-col items-center gap-4"
              file={file}
              onLoadProgress={loader.handleLoadProgress}
              onLoadSuccess={loader.handleLoadSuccess}
              onLoadError={loader.handleLoadError}
              loading={null}
              // El error se pinta arriba con su botón de reintento: el de react-pdf no lo tiene.
              error={null}
            >
              {loader.pageSizes === null ? (
                null
              ) : (
                loader.pageSizes.map((size, i, sizes) =>
                  renderPage({
                    pageNumber: i + 1,
                    pageCount: sizes.length,
                    size,
                    pageWidth: controls.pageWidth,
                    scrollRootRef: scrollRef,
                  }),
                )
              )}
            </Document>
          </div>
        )}
      </div>
    </div>
  );
}
