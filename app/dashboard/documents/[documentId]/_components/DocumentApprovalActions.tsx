'use client';

import { ActionFooter } from '@/components/ui/action-footer';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter, DialogHeader } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  DocumentStatus,
  ParticipantRole,
  ParticipantStatus,
} from '@/lib/enums/document';

import { useDocumentApproval } from '../_hooks/useDocumentApproval';

interface DocumentApprovalActionsProps {
  documentId: string;
  fileName: string;
  documentStatus: DocumentStatus;
  /** Papel de quien mira el documento (`myRole` del detalle). */
  myRole: ParticipantRole | null;
  /** Su estatus como colaborador (`myStatus` del detalle). */
  myStatus: ParticipantStatus | null;
}

/**
 * "Aprobar" y "Rechazar" para el usuario aprobador (historia "Implementar flujo de aprobación
 * previo al proceso de firma").
 *
 * Las tres condiciones para mostrarlas —ser el revisor asignado, que el documento espere
 * aprobación y que su decisión siga pendiente— se comprueban juntas y aquí dentro. El componente
 * decide si pintarse en vez de recibirlo resuelto porque las tres salen del mismo detalle y
 * repartirlas entre quien lo monta y él haría que se pudieran desincronizar.
 *
 * **Esto es presentación, no autorización.** El backend vuelve a comprobar las tres en cada
 * petición (ver `DocumentApprovalService`): ocultar un botón evita un error, no un acceso.
 */
export default function DocumentApprovalActions({
  documentId,
  fileName,
  documentStatus,
  myRole,
  myStatus,
}: DocumentApprovalActionsProps) {
  const t = useTranslations('documentDetail');
  const [isRejecting, setIsRejecting] = useState(false);
  const [resolutionNote, setResolutionNote] = useState('');
  const [reasonError, setReasonError] = useState(false);
  const { approveMutation, rejectMutation, isDeciding } =
    useDocumentApproval(documentId);

  const canDecide =
    myRole === ParticipantRole.Reviewer &&
    documentStatus === DocumentStatus.PendingApproval &&
    myStatus === ParticipantStatus.Pending;

  if (!canDecide) return null;

  return (
    <section
      aria-labelledby="document-approval-title"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-wider text-primary">{t('approval.eyebrow')}</p>
        <h2
          id="document-approval-title"
          className="text-base font-semibold text-foreground"
        >
          {t('approval.title')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('approval.description')}
        </p>
      </div>

      <ActionFooter>
        <Button variant="danger-ghost" disabled={isDeciding} onClick={() => { setResolutionNote(''); setReasonError(false); setIsRejecting(true); }}>
          {t('rejectAction')}
        </Button>
        <Button
          isLoading={approveMutation.isPending}
          loadingText={t('approval.approving')}
          disabled={isDeciding}
          onClick={() => approveMutation.mutate()}
        >
          {t('approval.approve')}
        </Button>
      </ActionFooter>
      <Dialog open={isRejecting}>
        <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-xl">
          <DialogHeader className="relative border-b px-6 py-5 pr-14">
            <DialogTitle className="text-xl font-semibold leading-snug">{t('approval.rejectTitle')}</DialogTitle>
            <p className="break-words text-sm text-muted-foreground">{fileName}</p>
            <Button type="button" iconOnly variant="ghost" size="sm" className="absolute right-4 top-4" aria-label={t('close')} disabled={isDeciding} onClick={() => setIsRejecting(false)}><X /></Button>
          </DialogHeader>
          <div className="space-y-5 px-6 py-6">
            <DialogDescription>{t('approval.rejectDescription')}</DialogDescription>
            <div className="space-y-3">
              <label htmlFor="resolutionNote" className="block text-sm font-medium">{t('approval.reason')}</label>
              <div className="flex flex-wrap gap-2">
                {(['dataError', 'missingInformation', 'incorrectAmount'] as const).map((reason) => <Button key={reason} type="button" variant="secondary" size="sm" disabled={isDeciding} onClick={() => { setResolutionNote(`${t(`approval.reasons.${reason}`)}: `); setReasonError(false); }}>{t(`approval.reasons.${reason}`)}</Button>)}
              </div>
              <Textarea id="resolutionNote" className="min-h-28 rounded-md bg-card px-4 text-base md:text-base" placeholder={t('approval.reasonPlaceholder')} value={resolutionNote} maxLength={300} aria-required="true" aria-invalid={reasonError} aria-describedby={reasonError ? 'resolutionNote-error' : undefined} disabled={isDeciding} onChange={(event) => { setResolutionNote(event.target.value); if (event.target.value.trim()) setReasonError(false); }} />
              {reasonError && <p id="resolutionNote-error" role="alert" className="text-xs text-destructive">{t('approval.reasonRequired')}</p>}
              <p className="text-right text-xs text-muted-foreground" aria-live="polite">{resolutionNote.length} / 300</p>
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-xl bg-muted/30 px-6 py-4">
            <Button variant="ghost" disabled={isDeciding} onClick={() => setIsRejecting(false)}>{t('cancel')}</Button>
            <Button isLoading={rejectMutation.isPending} loadingText={t('rejecting')} variant="danger" disabled={isDeciding} onClick={() => { if (!resolutionNote.trim()) { setReasonError(true); return; } rejectMutation.mutate(resolutionNote, { onSuccess: () => setIsRejecting(false) }); }}>{t('approval.confirmReject')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
