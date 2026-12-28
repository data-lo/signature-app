'use client';

import { ActionFooter } from '@/components/ui/action-footer';
import { FormFieldShell } from '@/components/form/form-field';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  DocumentStatus,
  ParticipantRole,
  ParticipantStatus,
} from '@/lib/enums/document';

import { useDocumentApproval } from '../_hooks/useDocumentApproval';

interface DocumentApprovalActionsProps {
  documentId: string;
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
  documentStatus,
  myRole,
  myStatus,
}: DocumentApprovalActionsProps) {
  const t = useTranslations('documentDetail');
  const [isRejecting, setIsRejecting] = useState(false);
  const [resolutionNote, setResolutionNote] = useState('');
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
        <Button variant="danger-ghost" disabled={isDeciding} onClick={() => setIsRejecting(true)}>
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
      <Dialog open={isRejecting} onOpenChange={(open) => { if (!isDeciding) setIsRejecting(open); }}>
        <DialogContent showCloseButton={false}>
          <DialogTitle>{t('rejectDocument')}</DialogTitle>
          <DialogDescription>{t('approval.rejectDescription')}</DialogDescription>
          <FormFieldShell id="resolutionNote" label={t('approval.reasonOptional')}>
            <Textarea
              id="resolutionNote"
              className="rounded-lg bg-card px-4 text-base md:text-base"
              placeholder={t('approval.reasonPlaceholder')}
              value={resolutionNote}
              disabled={isDeciding}
              onChange={(event) => setResolutionNote(event.target.value)}
            />
          </FormFieldShell>
          <DialogFooter>
            <Button variant="ghost" disabled={isDeciding} onClick={() => setIsRejecting(false)}>
              {t('cancel')}
            </Button>
            <Button
              isLoading={rejectMutation.isPending}
              loadingText={t('rejecting')}
              variant="danger"
              disabled={isDeciding}
              onClick={() => rejectMutation.mutate(resolutionNote, { onSuccess: () => setIsRejecting(false) })}
            >
              {t('approval.confirmReject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
