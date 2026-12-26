'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { ParticipantRole, ParticipantStatus, SignatureType } from '@/lib/enums/document';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useDocumentDetail } from '../[documentId]/_hooks/useDocumentDetail';
import type { DocumentParticipant } from '../[documentId]/_requests';

interface DocumentParticipantsDialogProps {
  documentId: string | null;
  fileName?: string;
  signatureType?: SignatureType | null;
  onOpenChange: (open: boolean) => void;
}

function ParticipantRow({ participant, userId }: { participant: DocumentParticipant; userId?: string }) {
  const t = useTranslations('documents.participantsDialog');
  const isWitness = participant.role === ParticipantRole.Witness;
  const isSigned = participant.status === ParticipantStatus.Signed;
  const initials = (participant.name || participant.email).trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const status = isWitness ? t('copy') : isSigned ? t('signed')
    : participant.status === ParticipantStatus.Rejected ? t('rejected') : t('pending');

  return (
    <li className="flex min-w-0 items-center gap-3 border-b border-border px-4 py-4 last:border-0 sm:px-5">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{initials}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="break-words font-semibold text-foreground">{participant.name}</span>
          {userId && participant.userId === userId && <span className="rounded-md border border-[#dbe3f0] bg-[#f1f5fb] px-2 py-0.5 text-xs text-[#304f8c] dark:bg-primary/15 dark:text-blue-200">{t('you')}</span>}
        </div>
        <p className="break-all text-sm text-muted-foreground">{participant.email}</p>
      </div>
      <span className={isSigned && !isWitness
        ? 'shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
        : 'shrink-0 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground'}>
        {status}
      </span>
    </li>
  );
}

function ParticipantsSection({ title, participants, userId }: { title: string; participants: DocumentParticipant[]; userId?: string }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {participants.length > 0 && <ul className="overflow-hidden rounded-lg border border-border">{participants.map((participant) => <ParticipantRow key={participant.id} participant={participant} userId={userId} />)}</ul>}
    </section>
  );
}

export default function DocumentParticipantsDialog({ documentId, fileName, signatureType, onOpenChange }: DocumentParticipantsDialogProps) {
  const t = useTranslations('documents.participantsDialog');
  const tCommon = useTranslations('common.ui');
  const tDocuments = useTranslations('documents.signatureTypes');
  const userId = useAuthStore((state) => state.user?.id);
  const { data, isLoading, isError } = useDocumentDetail(documentId ?? '', { enabled: documentId != null });
  const participants = data?.participants ?? [];
  const signers = participants.filter((participant) => participant.role === ParticipantRole.Signer);
  const witnesses = participants.filter((participant) => participant.role === ParticipantRole.Witness);
  const signedCount = signers.filter((participant) => participant.status === ParticipantStatus.Signed).length;
  const total = signers.length + witnesses.length;

  return (
    <Dialog open={documentId != null} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(85vh,48rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border px-5 py-5 sm:px-7">
          <DialogTitle className="text-xl font-semibold">{t('title')}</DialogTitle>
          <DialogDescription className={fileName ? 'uppercase' : undefined}>{fileName || t('description')}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          {isLoading && <div role="status" aria-label={t('loading')} className="flex flex-col gap-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-4 w-48" /><Skeleton className="h-4 w-40" /></div>}
          {isError && <ErrorAlert message={t('loadError')} />}
          {data && <div className="flex flex-col gap-6">
            <ParticipantsSection title={t('signersCount', { signed: signedCount, total: signers.length })} participants={signers} userId={userId} />
            {witnesses.length > 0 && <ParticipantsSection title={t('witnessesCount', { count: witnesses.length })} participants={witnesses} userId={userId} />}
          </div>}
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border bg-muted/30 px-5 py-4 sm:px-7">
          <p className="text-sm text-muted-foreground">{data && <>{t('total', { count: total })}{signatureType && <> · {t('signatureType', { type: tDocuments(signatureType) })}</>}</>}</p>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{tCommon('close')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
