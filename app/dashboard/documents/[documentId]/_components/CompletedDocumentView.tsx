'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ErrorAlert } from '@/components/ui/error-alert';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { formatLongDateTime } from '@/lib/format-datetime';
import { usePublicDocument } from '@/app/(public)/public/documents/[id]/_hooks/usePublicDocument';
import { InfoRow } from '@/app/(public)/_components/VerificationLayout';
import { SignerEvidenceCard } from '@/app/(public)/public/documents/[id]/_components/SignerEvidenceCard';
import { AuditXmlDownload } from '@/app/(public)/public/documents/[id]/_components/AuditXmlDownload';
import { SealDownloads } from '@/app/(public)/public/documents/[id]/_components/SealDownloads';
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
  const locale = useLocale();
  // Un documento puede acabar de firmarse o recibir la constancia después de una consulta pública.
  const evidence = usePublicDocument(document.id, { staleTime: 0 });
  const data = evidence.data?.isCompleted ? evidence.data : null;
  const [selectedSignerId, setSelectedSignerId] = useState<string | null>(null);
  const selectedSigner = data?.signers.find((signer) => signer.id === selectedSignerId);

  return (
    <PageContainer className="flex flex-col gap-6">
      <DocumentDetailHeader document={document} canDownload={Boolean(file.url)} />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
        <section aria-label={t('completed.signedDocument')} className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} fileName={document.fileName} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
        <aside aria-label={t('completed.record')} className="flex min-w-0 flex-col gap-4 lg:h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1">
          <DocumentParticipantsCard participants={document.participants} signerDetailsIds={new Set(data?.signers.map((signer) => signer.id) ?? [])} onSignerDetails={setSelectedSignerId} />
          {evidence.isLoading && <p role="status" className="text-sm text-muted-foreground">{t('completed.loadingRecord')}</p>}
          {evidence.isError && <div className="flex flex-wrap items-center gap-3"><ErrorAlert message={t('completed.recordError')} /><Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" onClick={() => void evidence.refetch()}>{t('retry')}</Button></div>}
          {!evidence.isLoading && !evidence.isError && !data && <Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" className="self-start" onClick={() => void evidence.refetch()}>{t('completed.refreshInformation')}</Button>}
          {data && <>
            <section className="rounded-xl border bg-card p-5">
              <h2 className="font-semibold">{t('completed.conservationRecord')}</h2>
              {data.conservationRecord?.issuedAt && <p className="mt-2 text-sm text-muted-foreground">{t('completed.certificateIssued')} <span className="font-medium text-foreground">{formatLongDateTime(data.conservationRecord.issuedAt, locale)}</span></p>}
              <InfoRow label={t('completed.tsaCertificate')} value={data.conservationRecord?.tsaCertificate} mono />
              <InfoRow label={t('completed.serialNumber')} value={data.conservationRecord?.serialNumber} mono />
              <InfoRow label={t('completed.tsaSerial')} value={data.integrityTsaCertificate?.serialNumber} mono />
              <InfoRow label={t('completed.tsaIssued')} value={data.integrityTsaCertificate?.issuedAt ? formatLongDateTime(data.integrityTsaCertificate.issuedAt, locale) : null} />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(data.sealEvidence.integrityFileBase64 || data.sealEvidence.timestampFileBase64 || data.downloads.canonical) && <DropdownMenu><DropdownMenuTrigger render={<Button type="button" variant="secondary" size="sm" />}>{t('completed.moreFiles')}<ChevronDown /></DropdownMenuTrigger><DropdownMenuContent align="end"><SealDownloads documentId={data.id} downloads={data.downloads} sealEvidence={data.sealEvidence} menu /></DropdownMenuContent></DropdownMenu>}
                <AuditXmlDownload documentId={data.id} compact />
                {data.sealingPending && <Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" size="sm" onClick={() => void evidence.refetch()}>{t('completed.refreshConservation')}</Button>}
              </div>
            </section>
          </>}
          <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">{t('info.title')}</h2><InfoRow label="ID" value={document.id} mono /><InfoRow label={t('info.pages')} value={data?.totalPages ?? document.totalPages} /><InfoRow label="Hash" value={data?.hash || document.hash || t('info.hashUnavailable')} mono /></section>
        </aside>
      </div>
      <Dialog open={Boolean(selectedSigner)} onOpenChange={(open) => { if (!open) setSelectedSignerId(null); }}>
        <DialogContent showCloseButton={false} className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('completed.signerInformation')}</DialogTitle>
            <DialogDescription>{t('completed.signerEvidence', { name: selectedSigner?.name ?? '' })}</DialogDescription>
          </DialogHeader>
          {selectedSigner && <SignerEvidenceCard key={selectedSigner.id} signer={selectedSigner} framed={false} compactSignature />}
          <div className="flex justify-end"><Button type="button" variant="ghost" onClick={() => setSelectedSignerId(null)}>{t('close')}</Button></div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
