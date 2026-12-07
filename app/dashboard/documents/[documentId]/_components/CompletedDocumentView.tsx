'use client';

import { useState } from 'react';
import { CheckCircle2, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ErrorAlert } from '@/components/ui/error-alert';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { formatLongDateTime } from '@/lib/format-datetime';
import { nameInitials } from '@/lib/name-initials';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import { usePublicDocument } from '@/app/(public)/public/documents/[id]/_hooks/usePublicDocument';
import { SignerEvidenceCard } from '@/app/(public)/public/documents/[id]/_components/SignerEvidenceCard';
import { AuditXmlDownload } from '@/app/(public)/public/documents/[id]/_components/AuditXmlDownload';
import { SealDownloads } from '@/app/(public)/public/documents/[id]/_components/SealDownloads';
import { InfoRow } from '@/app/(public)/public/documents/[id]/_components/VerificationLayout';
import type { DocumentDetail } from '../_requests';
import DocumentPreviewPanel from './DocumentPreviewPanel';

interface Props {
  document: DocumentDetail;
  file: { url: string | null; isLoading: boolean; isError: boolean; isRetrying: boolean; onRetry: () => void };
  shareAction: React.ReactNode;
}

/** Expediente de un documento terminado; la evidencia se consulta solo tras autorizar el detalle. */
export default function CompletedDocumentView({ document, file, shareAction }: Props) {
  // Un documento puede acabar de firmarse o recibir la constancia después de una consulta pública.
  const evidence = usePublicDocument(document.id, { staleTime: 0 });
  const download = useDownloadDocument();
  const data = evidence.data?.isCompleted ? evidence.data : null;
  const [selectedSignerId, setSelectedSignerId] = useState<string | null>(null);
  const selectedSigner = data?.signers.find((signer) => signer.id === selectedSignerId);

  return (
    <PageContainer className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><h1 className="break-words text-3xl font-bold tracking-tight">{document.fileName}</h1><p className="mt-2 text-muted-foreground">Solicitado por {document.creator}</p></div>
        <div className="flex flex-wrap items-start gap-3">
          <Button type="button" className="h-11 gap-2 px-4 font-semibold" disabled={download.isPending} onClick={() => download.mutate(document.id)}>
            {download.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
            {download.isPending ? 'Preparando descarga...' : 'Descargar documento'}
          </Button>
          {shareAction}
        </div>
      </div>
      <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>Todas las partes han firmado. El proceso ha finalizado.</p>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-start xl:grid-cols-[minmax(0,1fr)_520px]">
        <section aria-label="Documento firmado" className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
        <aside aria-label="Expediente del documento" className="flex min-w-0 flex-col gap-4">
          {evidence.isLoading && <p role="status" className="text-sm text-muted-foreground">Cargando información del expediente...</p>}
          {evidence.isError && <div className="flex flex-col gap-3"><ErrorAlert message="No se pudo cargar la información del expediente." /><Button type="button" variant="outline" onClick={() => void evidence.refetch()}>Reintentar</Button></div>}
          {!evidence.isLoading && !evidence.isError && !data && <div className="flex flex-col gap-3"><p className="text-sm text-muted-foreground">La información de verificación aún no está disponible.</p><Button type="button" variant="outline" onClick={() => void evidence.refetch()}>Actualizar información</Button></div>}
          {data && <>
            <section className="rounded-xl border bg-card p-4"><div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Firmantes</h2><span className="text-xs text-muted-foreground">{data.signers.length} {data.signers.length === 1 ? 'firmante' : 'firmantes'}</span></div>
              {data.signers.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No hay firmantes registrados.</p> : <div className="mt-2 divide-y divide-border">{data.signers.map((signer) => <div key={signer.id} className="flex flex-wrap items-center gap-3 py-3">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">{nameInitials(signer.name)}</span><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{signer.name}</p><p className="mt-1 text-xs text-muted-foreground">{signer.signatureTypeLabel}{signer.signedAt ? ` · ${formatLongDateTime(signer.signedAt)}` : ''}</p></div>
                <Button type="button" variant="outline" size="sm" aria-label={`Ver información de ${signer.name}`} onClick={() => setSelectedSignerId(signer.id)}>Ver información</Button>
              </div>)}</div>}
            </section>
            <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Constancia de conservación</h2>
              {data.conservationRecord ? <div className="mt-2"><p className="text-sm text-muted-foreground">Constancia NOM-151 disponible.</p><InfoRow label="Emitida" value={data.conservationRecord.issuedAt ? formatLongDateTime(data.conservationRecord.issuedAt) : null} /><InfoRow label="Certificado (TSA)" value={data.conservationRecord.tsaCertificate} mono /><InfoRow label="Número de serie" value={data.conservationRecord.serialNumber} mono /></div> : <p className="mt-2 text-sm text-muted-foreground">{data.sealingPending ? 'La constancia de conservación está pendiente de emitirse.' : 'Este documento no cuenta con una constancia de conservación emitida por un PSC.'}</p>}
              {data.sealingPending && <Button type="button" variant="outline" size="sm" className="mt-3" disabled={evidence.isFetching} onClick={() => void evidence.refetch()}>{evidence.isFetching ? 'Actualizando...' : 'Actualizar constancia'}</Button>}
              {data.integrityTsaCertificate && <div className="mt-2"><InfoRow label="Serie del certificado (TSA)" value={data.integrityTsaCertificate.serialNumber} mono /><InfoRow label="Emisión del certificado (TSA)" value={formatLongDateTime(data.integrityTsaCertificate.issuedAt)} /></div>}
              <div className="mt-4"><SealDownloads documentId={data.id} downloads={data.downloads} sealEvidence={data.sealEvidence} /></div>
            </section>
            <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Expediente de auditoría</h2><p className="mb-3 mt-2 text-sm text-muted-foreground">Incluye el documento y la evidencia de las firmas.</p><AuditXmlDownload documentId={data.id} /></section>
            <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Información del documento</h2><InfoRow label="ID" value={data.id} mono /><InfoRow label="Nombre del documento" value={data.fileName} /><InfoRow label="Creado por" value={data.createdBy} /><InfoRow label="Número de páginas" value={data.totalPages} /><InfoRow label="Hash" value={data.hash} mono /></section>
          </>}
        </aside>
      </div>
      <Dialog open={Boolean(selectedSigner)} onOpenChange={(open) => { if (!open) setSelectedSignerId(null); }}>
        <DialogContent showCloseButton={false} className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Información del firmante</DialogTitle>
            <DialogDescription>Consulta la evidencia de firma de {selectedSigner?.name}.</DialogDescription>
          </DialogHeader>
          {selectedSigner && <SignerEvidenceCard signer={selectedSigner} framed={false} />}
          <div className="flex justify-end"><Button type="button" variant="outline" onClick={() => setSelectedSignerId(null)}>Cerrar</Button></div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
