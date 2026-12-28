'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getDocumentsRequest } from '../../_requests';
import { Download } from 'lucide-react';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { InfoRow } from '@/app/(public)/_components/VerificationLayout';
import { DocumentStatus, ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionItem, AccordionContent, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Info } from 'lucide-react';
import type { DocumentDetail } from '../_requests';
import DocumentApprovalActions from './DocumentApprovalActions';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import DocumentPreviewPanel from './DocumentPreviewPanel';
import DocumentStatusNotices from './DocumentStatusNotices';
import PendingDocumentNotice from './PendingDocumentNotice';
import DocumentDetailHeader from './DocumentDetailHeader';
import DocumentStatusSummary from './DocumentStatusSummary';

interface Props {
  document: DocumentDetail;
  file: { url: string | null; isLoading: boolean; isError: boolean; isRetrying: boolean; onRetry: () => void };
  shareAction: React.ReactNode;
  onConfirmCancellationClick?: () => void;
}

/** Vista del participante mientras el documento sigue en curso. */
export default function PendingParticipantDocumentView({ document, file, shareAction, onConfirmCancellationClick }: Props) {
  const t = useTranslations('documentDetail');
  const signatureLabels = useTranslations('documents.signatureTypes');
  const locale = useLocale();
  const accountId = useAuthStore((state) => state.activeAccount?.id);
  const download = useDownloadDocument();
  const isApproving = document.status === DocumentStatus.PendingApproval && document.myRole === ParticipantRole.Reviewer && document.myStatus === ParticipantStatus.Pending;
  const { data: listItem } = useQuery({
    queryKey: ['documentListMetadata', accountId, document.id],
    queryFn: async () => {
      const result = await getDocumentsRequest({ id: document.id, page: 1, limit: 1 });
      return result.items.find((item) => item.id === document.id) ?? null;
    },
    enabled: isApproving && Boolean(accountId),
    retry: false,
  });
  const signatureType = document.signatureType ?? listItem?.signatureType;
  const creationDate = listItem?.createdAt ? new Date(listItem.createdAt) : null;
  const createdAt = creationDate && !Number.isNaN(creationDate.getTime())
    ? new Intl.DateTimeFormat(locale === 'es' ? 'es-MX' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(creationDate)
    : '—';
  const terminal = [DocumentStatus.Rejected, DocumentStatus.Cancelled, DocumentStatus.Expired].includes(document.status);
  if (isApproving) return <PageContainer className="flex flex-col gap-4">
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="min-w-0"><h1 className="break-words text-xl font-semibold uppercase">{document.fileName.replace(/\.[^.]+$/, '')}</h1><div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground"><span className="rounded-sm border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">{t('approval.status')}</span><span>{t.rich('approval.by', { creator: document.creator, strong: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong> })}</span><span>{signatureType ? signatureLabels(signatureType) : t('approval.signatureUnavailable')}</span><span>{t('approval.pages', { count: document.totalPages })}</span></div></div>
        <div className="flex flex-wrap gap-2">{shareAction}{file.url && <Button variant="secondary" size="sm" isLoading={download.isPending} loadingText={t('header.preparingDownload')} onClick={() => download.mutate(document.id)}><Download />{t('approval.download')}</Button>}</div>
      </div>
      <Accordion className="border-t px-5">
        <AccordionItem value="technical-details">
          <AccordionTrigger className="text-sm font-medium">{t('approval.technical')}</AccordionTrigger>
          <AccordionContent><InfoRow label="ID" value={document.id} /><InfoRow label={t('info.createdAt')} value={createdAt} /></AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
    <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
      <section aria-label={t('documentLabel')} className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} fileName={document.fileName} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
      <aside className="flex min-w-0 flex-col gap-4"><DocumentApprovalActions fileName={document.fileName} documentId={document.id} documentStatus={document.status} myRole={document.myRole} myStatus={document.myStatus} /><section className="rounded-xl border bg-card p-5"><h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('participantsCount', { count: document.participants.length })}</h2><DocumentParticipantsCard participants={document.participants} compact /></section></aside>
    </div>
  </PageContainer>;
  return <PageContainer className="flex flex-col gap-6">
    <DocumentDetailHeader documentId={document.id} fileName={document.fileName} creator={document.creator} shareAction={shareAction} />
    <DocumentStatusSummary document={document} />
    <PendingDocumentNotice status={document.status} />
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
      <section aria-label={t('documentLabel')} className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} fileName={document.fileName} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
      <aside aria-label={t('info.title')} className="flex min-w-0 flex-col gap-4">
        <DocumentApprovalActions fileName={document.fileName} documentId={document.id} documentStatus={document.status} myRole={document.myRole} myStatus={document.myStatus} />
        {!terminal && document.status !== DocumentStatus.CancellationPending && (document.myRole === ParticipantRole.Signer || document.myStatus !== ParticipantStatus.Pending) && <DocumentStatusNotices documentStatus={document.status} myStatus={document.myStatus} canSign={document.canSign} canConfirmCancellation={document.canConfirmCancellation} />}
        {document.canConfirmCancellation && <Button type="button" variant="danger-ghost" onClick={onConfirmCancellationClick}>{t('cancellation.confirm')}</Button>}
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">{t('participantsCount', { count: document.participants.length })}</h2><DocumentParticipantsCard participants={document.participants} showStatus={false} /></section>
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">{t('info.title')}</h2><InfoRow label="ID" value={document.id} mono /><InfoRow label={t('info.pages')} value={document.totalPages} /></section>
        {terminal ? <p className="text-sm text-muted-foreground">{t('pendingView.recordUnavailable')}</p> : <Alert variant="default" className="has-[>svg]:gap-x-2"><Info aria-hidden="true" /><AlertDescription>{t('pendingView.evidenceLater')}</AlertDescription></Alert>}
      </aside>
    </div>
  </PageContainer>;
}
