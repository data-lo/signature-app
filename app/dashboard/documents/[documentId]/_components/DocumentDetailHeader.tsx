'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getDocumentsRequest } from '../../_requests';
import { Download, Share2 } from 'lucide-react';
import { useState } from 'react';
import ShareDocumentDialog from '../../_components/ShareDocumentDialog';
import { Button } from '@/components/ui/button';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import type { DocumentDetail } from '../_requests';

/** Resumen y acciones compartidos por las distintas etapas del documento. */
export default function DocumentDetailHeader({ document, canDownload = true }: {
  document: DocumentDetail;
  canDownload?: boolean;
}) {
  const t = useTranslations();
  const download = useDownloadDocument();
  const [shareOpen, setShareOpen] = useState(false);
  const locale = useLocale();
  const accountId = useAuthStore((state) => state.activeAccount?.id);
  const { data: listItem } = useQuery({
    queryKey: ['documentListMetadata', accountId, document.id],
    queryFn: async () => {
      const result = await getDocumentsRequest({ id: document.id, page: 1, limit: 1 });
      return result.items.find((item) => item.id === document.id) ?? null;
    },
    enabled: Boolean(accountId),
    retry: false,
  });
  const signatureType = document.signatureType ?? listItem?.signatureType ?? document.mySignatureType;
  const created = listItem?.createdAt ? new Date(listItem.createdAt) : null;
  const dateLabel = created && !Number.isNaN(created.getTime())
    ? new Intl.DateTimeFormat(locale === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(created)
    : null;

  return <section className="min-w-0">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="min-w-0 break-words text-xl font-semibold uppercase">{document.fileName.replace(/\.[^.]+$/, '')}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>{t.rich('documentDetail.approval.by', { creator: document.creator, strong: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong> })}</span>
          {signatureType && <><span aria-hidden="true">·</span><span>{t(`documentDetail.header.signatureTypes.${signatureType}`)}</span></>}
          {document.totalPages > 0 && <><span aria-hidden="true">·</span><span>{t('documentDetail.approval.pages', { count: document.totalPages })}</span></>}
          {dateLabel && <><span aria-hidden="true">·</span><span>{dateLabel}</span></>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" size="md" onClick={() => setShareOpen(true)}><Share2 />{t('documentDetail.share.copyPublic')}</Button>{canDownload && <Button variant="secondary" size="md" isLoading={download.isPending} loadingText={t('documentDetail.header.preparingDownload')} onClick={() => download.mutate(document.id)}><Download />{t('documentDetail.approval.download')}</Button>}</div>
    </div>
    <ShareDocumentDialog documentId={shareOpen ? document.id : null} fileName={document.fileName} onOpenChange={setShareOpen} />

  </section>;
}

