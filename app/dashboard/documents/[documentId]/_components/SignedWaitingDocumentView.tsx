'use client';

import { useTranslations } from 'next-intl';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import type { DocumentDetail } from '../_requests';
import DocumentDetailHeader from './DocumentDetailHeader';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import DocumentPreviewPanel from './DocumentPreviewPanel';

export default function SignedWaitingDocumentView({ document, file }: {
  document: DocumentDetail;
  file: { url: string | null; isLoading: boolean; isError: boolean; isRetrying: boolean; onRetry: () => void };
}) {
  const t = useTranslations('documentDetail');
  return <PageContainer className="flex flex-col gap-6 pt-0 md:pt-0">
    <DocumentDetailHeader document={document} canDownload={Boolean(file.url)} />
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
      <section aria-label={t('documentLabel')} className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} fileName={document.fileName} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
      <aside className="flex min-w-0 flex-col gap-4 lg:h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1"><DocumentParticipantsCard participants={document.participants} /></aside>
    </div>
  </PageContainer>;
}
