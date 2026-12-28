'use client';

import { useTranslations } from 'next-intl';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { InfoRow } from '@/app/(public)/_components/VerificationLayout';
import { Button } from '@/components/ui/button';
import type { DocumentDetail } from '../_requests';
import DocumentApprovalActions from './DocumentApprovalActions';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import DocumentPreviewPanel from './DocumentPreviewPanel';
import DocumentDetailHeader from './DocumentDetailHeader';

interface Props {
  document: DocumentDetail;
  file: { url: string | null; isLoading: boolean; isError: boolean; isRetrying: boolean; onRetry: () => void };
  onConfirmCancellationClick?: () => void;
}

export default function PendingParticipantDocumentView({ document, file, onConfirmCancellationClick }: Props) {
  const t = useTranslations('documentDetail');
  return <PageContainer className="flex flex-col gap-6">
    <DocumentDetailHeader document={document} canDownload={Boolean(file.url)} />
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
      <section aria-label={t('documentLabel')} className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} fileName={document.fileName} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
      <aside aria-label={t('info.title')} className="flex min-w-0 flex-col gap-4 lg:h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1">
        <DocumentApprovalActions fileName={document.fileName} documentId={document.id} documentStatus={document.status} myRole={document.myRole} myStatus={document.myStatus} />
        {document.canConfirmCancellation && <Button type="button" variant="danger-ghost" onClick={onConfirmCancellationClick}>{t('cancellation.confirm')}</Button>}
        <DocumentParticipantsCard participants={document.participants} />
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">{t('info.title')}</h2><InfoRow label="ID" value={document.id} mono /><InfoRow label={t('info.pages')} value={document.totalPages} /><InfoRow label="Hash" value={document.hash || t('info.hashUnavailable')} mono /></section>
      </aside>
    </div>
  </PageContainer>;
}
