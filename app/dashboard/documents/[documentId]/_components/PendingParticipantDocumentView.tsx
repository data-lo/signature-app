'use client';

import PageContainer from '@/app/dashboard/_components/PageContainer';
import { InfoRow } from '@/app/(public)/_components/VerificationLayout';
import { DocumentStatus, ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import { Button } from '@/components/ui/button';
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
  const terminal = [DocumentStatus.Rejected, DocumentStatus.Cancelled, DocumentStatus.Expired].includes(document.status);
  return <PageContainer className="flex flex-col gap-6">
    <DocumentDetailHeader documentId={document.id} fileName={document.fileName} creator={document.creator} shareAction={shareAction} />
    <DocumentStatusSummary document={document} />
    <PendingDocumentNotice status={document.status} />
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-start xl:grid-cols-[minmax(0,1fr)_520px]">
      <section aria-label="Documento" className="min-w-0"><DocumentPreviewPanel fileUrl={file.url} isLoading={file.isLoading} isError={file.isError} isRetrying={file.isRetrying} onRetry={file.onRetry} isBlocked={false} /></section>
      <aside aria-label="Información del documento" className="flex min-w-0 flex-col gap-4">
        <DocumentApprovalActions documentId={document.id} documentStatus={document.status} myRole={document.myRole} myStatus={document.myStatus} />
        {!terminal && document.status !== DocumentStatus.CancellationPending && (document.myRole === ParticipantRole.Signer || document.myStatus !== ParticipantStatus.Pending) && <DocumentStatusNotices documentStatus={document.status} myStatus={document.myStatus} canSign={document.canSign} canConfirmCancellation={document.canConfirmCancellation} />}
        {document.canConfirmCancellation && <Button type="button" variant="destructive" onClick={onConfirmCancellationClick}>Confirmar cancelación</Button>}
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Participantes ({document.participants.length})</h2><DocumentParticipantsCard participants={document.participants} showStatus={false} /></section>
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Información del documento</h2><InfoRow label="ID" value={document.id} mono /><InfoRow label="Número de páginas" value={document.totalPages} /></section>
        {terminal ? <p className="text-sm text-muted-foreground">El expediente completo no está disponible.</p> : <Alert variant="default" className="has-[>svg]:gap-x-2"><Info aria-hidden="true" /><AlertDescription>La evidencia de firma estará disponible al finalizar el proceso.</AlertDescription></Alert>}
      </aside>
    </div>
  </PageContainer>;
}
