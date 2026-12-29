'use client';

import { useTranslations } from 'next-intl';
import { Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import { copyTextToClipboard } from '@/lib/clipboard';
import type { PublicDocumentView } from '../_requests';

export default function PublicDocumentHeader({ document }: { document: PublicDocumentView }) {
  const t = useTranslations();
  const types = [...new Set(document.signers.map((signer) => signer.signatureType).filter((type) => type != null))];
  const signatureType = types.length === 1 ? types[0] : null;
  const hasMetadata = Boolean(document.createdBy || signatureType || (document.totalPages && document.totalPages > 0));

  async function copy(value: string, kind: 'id' | 'hash') {
    const copied = await copyTextToClipboard(value);
    if (copied) toast.success(t(kind === 'id' ? 'documentDetail.header.idCopied' : 'documentDetail.completed.copySuccess'));
    else toast.error(t(kind === 'id' ? 'documentDetail.header.idCopyError' : 'documentDetail.completed.copyError'));
  }

  const identifier = (value: string, label: string, kind: 'id' | 'hash', separator = true) => (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {separator && <span aria-hidden="true" className="mr-1">·</span>}
      <span>{label}: <span className="font-medium text-foreground" title={value}>{value.length > 8 ? `${value.slice(0, 8)}…` : value}</span></span>
      <button type="button" aria-label={t(kind === 'id' ? 'documentDetail.completed.copyId' : 'documentDetail.completed.copyHash')} onClick={() => void copy(value, kind)} className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Copy aria-hidden="true" className="size-4" /></button>
    </span>
  );

  return (
    <section className="border-b border-border bg-card px-4 py-4 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          {document.createdBy && <span>{t.rich('documentDetail.approval.by', { creator: document.createdBy, strong: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong> })}</span>}
          {signatureType && <>{document.createdBy && <span aria-hidden="true">·</span>}<span>{t(`documentDetail.header.signatureTypes.${signatureType}`)}</span></>}
          {document.totalPages != null && document.totalPages > 0 && <>{(document.createdBy || signatureType) && <span aria-hidden="true">·</span>}<span>{t('documentDetail.approval.pages', { count: document.totalPages })}</span></>}
          {identifier(document.id, 'ID', 'id', hasMetadata)}
          {document.isCompleted && document.hash && identifier(document.hash, 'Hash', 'hash')}
        </div>
      </div>
    </section>
  );
}
