'use client';

import PdfDocumentViewer from '@/components/pdf/PdfDocumentViewer';

interface PdfPreviewProps {
  file: File | string;
  fileName?: string;
  /**
   * Pide un origen nuevo del archivo cuando el PDF no carga. Si se pasa, "Reintentar" lo usa en
   * vez de repetir la descarga con la MISMA URL — que, vencida o rechazada por MinIO, volvería a
   * fallar igual. Al llegar la URL nueva el visor se reinicia solo (ver `usePdfDocumentLoader`).
   */
  onRefreshFile?: () => void;
}

/**
 * Visor de sólo lectura del PDF (detalle del documento y previsualización de documentos
 * personales), con la barra de página y zoom del visor común (`PdfDocumentViewer`).
 *
 * Dibuja sólo las páginas cercanas a lo visible (ver `LazyPdfPage`), muestra el porcentaje de
 * descarga mientras llega el archivo y, si falla, ofrece reintentar sin recargar la pantalla (ver
 * `usePdfDocumentLoader`).
 *
 * Con `onRefreshFile`, el reintento pide una URL prefirmada nueva en lugar de repetir la que
 * falló: es lo que permite recuperarse de una URL vencida sin recargar la pantalla.
 *
 * @param props.file - URL prefirmada del documento o el `File` local.
 * @param props.onRefreshFile - Opcional: renueva el origen del archivo al reintentar.
 * @returns La barra de controles y el panel con las páginas del documento.
 *
 * @example
 * ```tsx
 * <PdfPreview file={fileUrl} onRefreshFile={() => void refetchFileUrl()} />
 * ```
 */
export default function PdfPreview({ file, fileName, onRefreshFile }: PdfPreviewProps) {
  return <PdfDocumentViewer file={file} fileName={fileName} onRetry={onRefreshFile} />;
}
