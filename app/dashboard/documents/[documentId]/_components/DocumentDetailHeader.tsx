'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { DocumentStatus, ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import { Accordion, AccordionItem, AccordionContent, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { InfoRow } from '@/app/(public)/_components/VerificationLayout';
import { DOCUMENT_STATUS_LABELS } from '../../_config/filters';
import { getDocumentsRequest } from '../../_requests';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import type { DocumentDetail } from '../_requests';

const STATUS_COLORS: Record<DocumentStatus, string> = {
  [DocumentStatus.Created]: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
  [DocumentStatus.PendingApproval]: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
  [DocumentStatus.PendingSignature]: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
  [DocumentStatus.CertificationPending]: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200',
  [DocumentStatus.CertificationFailed]: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
  [DocumentStatus.Completed]: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  [DocumentStatus.Rejected]: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200',
  [DocumentStatus.Expired]: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
  [DocumentStatus.CancellationPending]: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
  [DocumentStatus.Cancelled]: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
};

/** Resumen y acciones compartidos por las distintas etapas del documento. */
export default function DocumentDetailHeader({ document, shareAction, canDownload = true }: {
  document: DocumentDetail;
  shareAction: ReactNode;
  canDownload?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const accountId = useAuthStore((state) => state.activeAccount?.id);
  const download = useDownloadDocument();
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
  const creationDate = listItem?.createdAt ? new Date(listItem.createdAt) : null;
  const createdAt = creationDate && !Number.isNaN(creationDate.getTime())
    ? new Intl.DateTimeFormat(locale === 'es' ? 'es-MX' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(creationDate)
    : '—';
  const status = document.status === DocumentStatus.PendingApproval && document.myRole === ParticipantRole.Reviewer && document.myStatus === ParticipantStatus.Pending
    ? t('documentDetail.approval.status')
    : document.canSign ? t('documents.status.myPendingSignature') : t(DOCUMENT_STATUS_LABELS[document.status]);

  return <section className="min-w-0 overflow-hidden rounded-xl border bg-card">
    <div className="flex flex-wrap items-start justify-between gap-4 p-5">
      <div className="min-w-0">
        <h1 className="break-words text-xl font-semibold uppercase">{document.fileName.replace(/\.[^.]+$/, '')}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <span className={`rounded-sm border px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[document.status]}`}>{status}</span>
          <span>{t.rich('documentDetail.approval.by', { creator: document.creator, strong: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong> })}</span>
          <span>{signatureType ? t(`documents.signatureTypes.${signatureType}`) : t('documentDetail.approval.signatureUnavailable')}</span>
          <span>{t('documentDetail.approval.pages', { count: document.totalPages })}</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">{shareAction}{canDownload && <Button variant="secondary" size="sm" isLoading={download.isPending} loadingText={t('documentDetail.header.preparingDownload')} onClick={() => download.mutate(document.id)}><Download />{t('documentDetail.approval.download')}</Button>}</div>
    </div>
    <Accordion className="border-t px-5"><AccordionItem value="document-information"><AccordionTrigger className="text-sm font-medium">{t('documentDetail.approval.technical')}</AccordionTrigger><AccordionContent><InfoRow label="ID" value={document.id} /><InfoRow label={t('documentDetail.info.createdAt')} value={createdAt} /></AccordionContent></AccordionItem></Accordion>
  </section>;
}
