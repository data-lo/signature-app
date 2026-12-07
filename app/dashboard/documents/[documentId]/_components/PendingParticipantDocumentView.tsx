'use client';

import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { InfoRow } from '@/app/(public)/public/documents/[id]/_components/VerificationLayout';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import { ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import type { DocumentDetail } from '../_requests';
import DocumentApprovalActions from './DocumentApprovalActions';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import DocumentPreviewPanel from './DocumentPreviewPanel';
import DocumentStatusNotices from './DocumentStatusNotices';
import PendingDocumentNotice from './PendingDocumentNotice';

interface Props {
  document: DocumentDetail;
  file: { url: string | null; isLoading: boolean; isError: boolean; isRetrying: boolean; onRetry: () => void };
  shareAction: React.ReactNode;
}

/** Vista del participante mientras el documento sigue en curso. */
export default function PendingParticipantDocumentView({ document, file, shareAction }: Props) {
  const download = useDownloadDocument();
  return <PageContainer className="flex flex-col gap-6">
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
    <PendingDocumentNotice />
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-start xl:grid-cols-[minmax(0,1fr)_520px]">
      <section aria-label="Documento" className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
      <aside aria-label="Información del documento" className="flex min-w-0 flex-col gap-4">
        <DocumentApprovalActions documentId={document.id} documentStatus={document.status} myRole={document.myRole} myStatus={document.myStatus} />
        {(document.myRole === ParticipantRole.Signer || document.myStatus !== ParticipantStatus.Pending) && <DocumentStatusNotices documentStatus={document.status} myStatus={document.myStatus} canSign={document.canSign} canConfirmCancellation={document.canConfirmCancellation} />}
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Participantes ({document.participants.length})</h2><DocumentParticipantsCard participants={document.participants} showStatus={false} /></section>
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Información del documento</h2><InfoRow label="ID" value={document.id} mono /><InfoRow label="Nombre del documento" value={document.fileName} /><InfoRow label="Creado por" value={document.creator} /><InfoRow label="Número de páginas" value={document.totalPages} /></section>
        <p className="text-sm text-muted-foreground">La evidencia de firma podrá consultarse cuando se complete el proceso.</p>
      </aside>
    </div>
  </PageContainer>;
}
