'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';

interface Props {
  documentId: string;
  fileName: string;
  creator: string;
  shareAction: ReactNode;
}

/**
 * Encabezado del detalle de un documento: su nombre como título, quién lo solicitó y las acciones
 * de descargar y compartir.
 *
 * Usa el `PageHeader` común. Con un nombre largo, el título se parte en varias líneas y las
 * acciones bajan a una fila propia en vez de apretarlo.
 *
 * @param props.documentId - Documento que se descarga.
 * @param props.fileName - Nombre del archivo; es el título de la pantalla.
 * @param props.creator - Nombre de quien solicitó la firma.
 * @param props.shareAction - Acción de compartir, ya armada por quien llama.
 * @returns El encabezado.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <DocumentDetailHeader documentId="doc-1" fileName="contrato.pdf" creator="Ana" shareAction={share} />
 * ```
 */
export default function DocumentDetailHeader({ documentId, fileName, creator, shareAction }: Props) {
  const t = useTranslations('documentDetail');
  const download = useDownloadDocument();
  return (
    <PageHeader
      title={fileName}
      description={t('header.requestedBy', { creator })}
      actions={
        <>
          <Button type="button" className="h-11 gap-2 px-4 font-semibold" disabled={download.isPending} onClick={() => download.mutate(documentId)}>
            {download.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
            {download.isPending ? t('header.preparingDownload') : t('header.download')}
          </Button>
          {shareAction}
        </>
      }
    />
  );
}
