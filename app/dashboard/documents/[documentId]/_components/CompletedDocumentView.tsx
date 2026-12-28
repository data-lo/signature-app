'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ErrorAlert } from '@/components/ui/error-alert';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { formatLongDateTime } from '@/lib/format-datetime';
import { nameInitials } from '@/lib/name-initials';
import { usePublicDocument } from '@/app/(public)/public/documents/[id]/_hooks/usePublicDocument';
import { SignerEvidenceCard } from '@/app/(public)/public/documents/[id]/_components/SignerEvidenceCard';
import { AuditXmlDownload } from '@/app/(public)/public/documents/[id]/_components/AuditXmlDownload';
import { SealDownloads } from '@/app/(public)/public/documents/[id]/_components/SealDownloads';
import { InfoRow } from '@/app/(public)/_components/VerificationLayout';
import type { DocumentDetail } from '../_requests';
import DocumentPreviewPanel from './DocumentPreviewPanel';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import DocumentDetailHeader from './DocumentDetailHeader';
import DocumentStatusSummary from './DocumentStatusSummary';

interface Props {
  document: DocumentDetail;
  file: { url: string | null; isLoading: boolean; isError: boolean; isRetrying: boolean; onRetry: () => void };
  shareAction: React.ReactNode;
}

/**
 * Expediente de un documento firmado por todos (`Completed`, `CertificationPending` o
 * `CertificationFailed`); la evidencia se consulta solo tras autorizar el detalle.
 */
export default function CompletedDocumentView({ document, file, shareAction }: Props) {
  const t = useTranslations('documentDetail');
  const locale = useLocale();
  // Un documento puede acabar de firmarse o recibir la constancia después de una consulta pública.
  const evidence = usePublicDocument(document.id, { staleTime: 0 });
  const data = evidence.data?.isCompleted ? evidence.data : null;
  const [selectedSignerId, setSelectedSignerId] = useState<string | null>(null);
  const selectedSigner = data?.signers.find((signer) => signer.id === selectedSignerId);

  return (
    <PageContainer className="flex flex-col gap-6">
      <DocumentDetailHeader document={document} shareAction={shareAction} canDownload={Boolean(file.url)} />
      {/* Estado general (Completado, o la certificación en proceso / que requiere atención) y la
        participación de quien mira, por separado. Los tres estados dicen que firmaron todos. */}
      <DocumentStatusSummary document={document} />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
        <section aria-label={t('completed.signedDocument')} className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} fileName={document.fileName} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
        <aside aria-label={t('completed.record')} className="flex min-w-0 flex-col gap-4">
          <DocumentParticipantsCard participants={document.participants} />
          {evidence.isLoading && <p role="status" className="text-sm text-muted-foreground">{t('completed.loadingRecord')}</p>}
          {evidence.isError && <div className="flex flex-col gap-3"><ErrorAlert message={t('completed.recordError')} /><Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" onClick={() => void evidence.refetch()}>{t('retry')}</Button></div>}
          {!evidence.isLoading && !evidence.isError && !data && <div className="flex flex-col gap-3"><p className="text-sm text-muted-foreground">{t('completed.verificationUnavailable')}</p><Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" onClick={() => void evidence.refetch()}>{t('completed.refreshInformation')}</Button></div>}
          {data && <>
            <section className="rounded-xl border bg-card p-4"><div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{t('completed.signers')}</h2><span className="text-xs text-muted-foreground">{t('completed.signerCount', { count: data.signers.length })}</span></div>
              {data.signers.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">{t('completed.noSigners')}</p> : <div className="mt-2 divide-y divide-border">{data.signers.map((signer) => <div key={signer.id} className="flex flex-wrap items-center gap-3 py-3">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">{nameInitials(signer.name)}</span><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{signer.name}</p><p className="mt-1 text-xs text-muted-foreground">{signer.signatureTypeLabel}{signer.signedAt ? ` · ${formatLongDateTime(signer.signedAt, locale)}` : ''}</p></div>
                <Button size="sm" type="button" variant="secondary" aria-label={t('completed.viewSignerInformation', { name: signer.name })} onClick={() => setSelectedSignerId(signer.id)}>{t('completed.viewInformation')}</Button>
              </div>)}</div>}
            </section>
            <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">{t('completed.conservationRecord')}</h2>
              {data.conservationRecord ? <div className="mt-2"><p className="text-sm text-muted-foreground">{t('completed.conservationAvailable')}</p><InfoRow label={t('completed.issued')} value={data.conservationRecord.issuedAt ? formatLongDateTime(data.conservationRecord.issuedAt, locale) : null} /><InfoRow label={t('completed.tsaCertificate')} value={data.conservationRecord.tsaCertificate} mono /><InfoRow label={t('completed.serialNumber')} value={data.conservationRecord.serialNumber} mono /></div> : <p className="mt-2 text-sm text-muted-foreground">{data.sealingPending ? t('completed.conservationPending') : t('completed.noConservation')}</p>}
              {data.sealingPending && <Button isLoading={evidence.isFetching} loadingText={t('completed.refreshing')} type="button" variant="secondary" className="mt-3" onClick={() => void evidence.refetch()}>{t('completed.refreshConservation')}</Button>}
              {data.integrityTsaCertificate && <div className="mt-2"><InfoRow label={t('completed.tsaSerial')} value={data.integrityTsaCertificate.serialNumber} mono /><InfoRow label={t('completed.tsaIssued')} value={formatLongDateTime(data.integrityTsaCertificate.issuedAt, locale)} /></div>}
              <div className="mt-4"><SealDownloads documentId={data.id} downloads={data.downloads} sealEvidence={data.sealEvidence} /></div>
            </section>
            <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">{t('completed.auditRecord')}</h2><p className="mb-3 mt-2 text-sm text-muted-foreground">{t('completed.auditRecordDescription')}</p><AuditXmlDownload documentId={data.id} /></section>
            <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">{t('info.title')}</h2><InfoRow label="ID" value={data.id} mono /><InfoRow label={t('info.pages')} value={data.totalPages} /><InfoRow label="Hash" value={data.hash} mono /></section>
          </>}
        </aside>
      </div>
      <Dialog open={Boolean(selectedSigner)} onOpenChange={(open) => { if (!open) setSelectedSignerId(null); }}>
        <DialogContent showCloseButton={false} className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('completed.signerInformation')}</DialogTitle>
            <DialogDescription>{t('completed.signerEvidence', { name: selectedSigner?.name ?? '' })}</DialogDescription>
          </DialogHeader>
          {selectedSigner && <SignerEvidenceCard signer={selectedSigner} framed={false} />}
          <div className="flex justify-end"><Button type="button" variant="ghost" onClick={() => setSelectedSignerId(null)}>{t('close')}</Button></div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
