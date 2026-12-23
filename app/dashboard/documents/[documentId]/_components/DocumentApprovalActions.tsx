'use client';

import { FormFieldShell } from '@/components/form/form-field';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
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
      className="flex flex-col gap-3 rounded-lg border border-border p-4"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="document-approval-title"
          className="text-sm font-medium text-foreground"
        >
          {t('approval.title')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('approval.description')}
        </p>
      </div>

      {isRejecting ? (
        <div className="flex flex-col gap-2">
          {/*
            El comentario es opcional —negar la autorización es una decisión válida por sí sola—
            pero se pide antes de confirmar porque es lo único que el creador va a recibir para
            entender qué corregir.
          */}
          <FormFieldShell id="resolutionNote" label={t('approval.reasonOptional')}>
          <Textarea
            id="resolutionNote"
            className="rounded-lg bg-card px-4 text-base md:text-base"
            placeholder={t('approval.reasonPlaceholder')}
            value={resolutionNote}
            onChange={(event) => setResolutionNote(event.target.value)}
          />
          </FormFieldShell>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="destructive"
              disabled={isDeciding}
              onClick={() => rejectMutation.mutate(resolutionNote)}
            >
              {rejectMutation.isPending ? t('rejecting') : t('approval.confirmReject')}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isDeciding}
              onClick={() => setIsRejecting(false)}
            >
              {t('cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button
            type="button"
            disabled={isDeciding}
            onClick={() => approveMutation.mutate()}
          >
            {approveMutation.isPending ? t('approval.approving') : t('approval.approve')}
          </Button>
          <Button
            type="button"
            variant="destructive-outline"
            disabled={isDeciding}
            onClick={() => setIsRejecting(true)}
          >
            {t('rejectAction')}
          </Button>
        </div>
      )}
    </section>
  );
}
