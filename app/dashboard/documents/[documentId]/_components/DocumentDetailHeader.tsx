'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { DOCUMENTS_SECTIONS } from '../../_config/sections';
import { ArrowLeft, Download } from 'lucide-react';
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
  return (
    <PageHeader
      title={fileName}
      description={t('header.requestedBy', { creator })}
      actions={
        <>
          <DocumentHeaderActions documentId={documentId} />
          {shareAction}
        </>
      }
    />
  );
}

export function DocumentHeaderActions({
  documentId,
  canDownload = true,
}: {
  documentId: string;
  canDownload?: boolean;
}) {
  const t = useTranslations('documentDetail');
  const tc = useTranslations('common.actions');
  const download = useDownloadDocument();
  return (
    <>
      <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={DOCUMENTS_SECTIONS.list.href} />}>
        <ArrowLeft aria-hidden />
        {tc('back')}
      </Button>
      {canDownload && (
        <Button
          variant="secondary"
          size="sm"
          isLoading={download.isPending}
          loadingText={t('header.preparingDownload')}
          onClick={() => download.mutate(documentId)}
        >
          <Download aria-hidden />
          {t('header.download')}
        </Button>
      )}
    </>
  );
}
