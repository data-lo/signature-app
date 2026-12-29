'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { CardLoadingSkeleton } from '@/components/ui/card-loading-skeleton';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { usePublicDocument } from '@/app/(public)/public/documents/[id]/_hooks/usePublicDocument';
import SignerEvidenceDialog from '@/app/(public)/public/documents/[id]/_components/SignerEvidenceDialog';
import ConservationCard from '@/app/(public)/public/documents/[id]/_components/ConservationCard';
import type { DocumentDetail } from '../_requests';
import DocumentPreviewPanel from './DocumentPreviewPanel';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import DocumentDetailHeader from './DocumentDetailHeader';

interface Props {
  document: DocumentDetail;
  file: { url: string | null; isLoading: boolean; isError: boolean; isRetrying: boolean; onRetry: () => void };
}

/**
 * Expediente de un documento firmado por todos (`Completed`, `CertificationPending` o
 * `CertificationFailed`); la evidencia se consulta solo tras autorizar el detalle.
 */
export default function CompletedDocumentView({ document, file }: Props) {
  const t = useTranslations('documentDetail');
  // Un documento puede acabar de firmarse o recibir la constancia después de una consulta pública.
  const evidence = usePublicDocument(document.id, { staleTime: 0 });
  const data = evidence.data?.isCompleted ? evidence.data : null;
  const [selectedSignerId, setSelectedSignerId] = useState<string | null>(null);
  const selectedSigner = data?.signers.find((signer) => signer.id === selectedSignerId);

  return (
    <PageContainer className="flex flex-col gap-6 pt-0 md:pt-0">
      <DocumentDetailHeader document={document} canDownload={Boolean(file.url)} completedHash={data?.hash} />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
        <section aria-label={t('completed.signedDocument')} className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} fileName={document.fileName} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
        <aside aria-label={t('completed.record')} className="flex min-w-0 flex-col gap-4 lg:h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1">
          <DocumentParticipantsCard participants={document.participants} signerDetailsIds={new Set(data?.signers.map((signer) => signer.id) ?? [])} onSignerDetails={setSelectedSignerId} />
          {evidence.isLoading && <CardLoadingSkeleton label={t('completed.loadingRecord')} rows={2} footer />}
          {evidence.isError && <div className="flex flex-wrap items-center gap-3"><ErrorAlert message={t('completed.recordError')} /><Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" onClick={() => void evidence.refetch()}>{t('retry')}</Button></div>}
          {!evidence.isLoading && !evidence.isError && !data && <Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" className="self-start" onClick={() => void evidence.refetch()}>{t('completed.refreshInformation')}</Button>}
          {data && <ConservationCard document={data} isRefreshing={evidence.isFetching} onRefresh={() => void evidence.refetch()} />}
        </aside>
      </div>
      <SignerEvidenceDialog signer={selectedSigner} onClose={() => setSelectedSignerId(null)} />
    </PageContainer>
  );
}
