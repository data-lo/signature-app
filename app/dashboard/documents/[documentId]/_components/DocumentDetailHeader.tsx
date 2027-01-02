'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getDocumentsRequest } from '../../_requests';
import { Copy, Download, Share2 } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { copyTextToClipboard } from '@/lib/clipboard';
import ShareDocumentDialog from '../../_components/ShareDocumentDialog';
import { Button } from '@/components/ui/button';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import { DocumentStatus } from '@/lib/enums/document';
import type { DocumentDetail } from '../_requests';
import DocumentInfoBar from '../../_components/DocumentInfoBar';

/** Resumen y acciones compartidos por las distintas etapas del documento. */
export default function DocumentDetailHeader({ document, canDownload = true, completedHash }: {
  document: DocumentDetail;
  canDownload?: boolean;
  completedHash?: string | null;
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
    ? `${new Intl.DateTimeFormat(locale === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(created)} · ${new Intl.DateTimeFormat(locale === 'es' ? 'es-MX' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(created)}`
    : null;
  const shortId = document.id.length > 8 ? `${document.id.slice(0, 8)}…` : document.id;
  const hash = document.status === DocumentStatus.Completed ? document.hash ?? completedHash : null;

  async function copyDocumentId() {
    const copied = await copyTextToClipboard(document.id);
    if (copied) toast.success(t('documentDetail.header.idCopied'));
    else toast.error(t('documentDetail.header.idCopyError'));
  }

  async function copyHash() {
    if (!hash) return;
    const copied = await copyTextToClipboard(hash);
    if (copied) toast.success(t('documentDetail.completed.copySuccess'));
    else toast.error(t('documentDetail.completed.copyError'));
  }

  return <DocumentInfoBar className="lg:col-span-2">
    <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="sr-only">{document.fileName.replace(/\.[^.]+$/, '')}</h1>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>{t.rich('documentDetail.approval.by', { creator: document.creator, strong: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong> })}</span>
          {signatureType && <><span aria-hidden="true">·</span><span>{t(`documentDetail.header.signatureTypes.${signatureType}`)}</span></>}
          {document.totalPages > 0 && <><span aria-hidden="true">·</span><span>{t('documentDetail.approval.pages', { count: document.totalPages })}</span></>}
          {dateLabel && <><span aria-hidden="true">·</span><span>{dateLabel}</span></>}
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span aria-hidden="true" className="mr-1">·</span>
            <span>ID: <span className="font-medium text-foreground" title={document.id}>{shortId}</span></span>
            <button type="button" aria-label={t('documentDetail.completed.copyId')} title={t('documentDetail.completed.copyId')} onClick={() => void copyDocumentId()} className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Copy aria-hidden="true" className="size-4" /></button>
          </span>
          {hash && <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span aria-hidden="true" className="mr-1">·</span>
            <span>Hash: <span className="font-medium text-foreground" title={hash}>{hash.length > 8 ? `${hash.slice(0, 8)}…` : hash}</span></span>
            <button type="button" aria-label={t('documentDetail.completed.copyHash')} title={t('documentDetail.completed.copyHash')} onClick={() => void copyHash()} className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Copy aria-hidden="true" className="size-4" /></button>
          </span>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" size="md" onClick={() => setShareOpen(true)}><Share2 />{t('documentDetail.share.copyPublic')}</Button>{canDownload && <Button variant="secondary" size="md" isLoading={download.isPending} loadingText={t('documentDetail.header.preparingDownload')} onClick={() => download.mutate(document.id)}><Download />{t('documentDetail.approval.download')}</Button>}</div>
    </div>
    <ShareDocumentDialog documentId={shareOpen ? document.id : null} fileName={document.fileName} onOpenChange={setShareOpen} />

  </DocumentInfoBar>;
}

