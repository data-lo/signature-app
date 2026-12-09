'use client';

import { ErrorAlert } from '@/components/ui/error-alert';
import { useEffect, useState } from 'react';
import type { FormEventHandler } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Check, CircleCheck, Loader2, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import type { DocumentDetail } from '../_requests';
import type { DocumentLoadErrorKind } from '../_errors';
import type { ShareLinkStatus } from '../_hooks/useShareDocumentLink';
import AdvancedSignatureDialog, {
  type AdvancedSignatureSubmitValues,
} from './AdvancedSignatureDialog';
import CancellationConfirmDialog from './CancellationConfirmDialog';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import GuidedFielSigning from './GuidedFielSigning';
import GuidedSimpleSigning from './GuidedSimpleSigning';
import GuidedBiometricSigning from './GuidedBiometricSigning';
import CompletedDocumentView from './CompletedDocumentView';
import PendingParticipantDocumentView from './PendingParticipantDocumentView';
import { DocumentStatus, isFullySignedDocumentStatus, ParticipantRole, ParticipantStatus, SignatureType } from '@/lib/enums/document';
import DocumentStatusSummary from './DocumentStatusSummary';
import DocumentApprovalActions from './DocumentApprovalActions';
import DocumentPreviewPanel from './DocumentPreviewPanel';
import DocumentSignaturePanel, {
  type DocumentSigningProps,
} from './DocumentSignaturePanel';
import type { BiometricSigningProps } from '@/components/biometric-signature/BiometricSignaturePanel';
import DocumentStatusNotices from './DocumentStatusNotices';
import RejectDocumentForm from './RejectDocumentForm';
import ShareDocumentLinkAction from './ShareDocumentLinkAction';
import SignatureRequiredDialog from './SignatureRequiredDialog';
import SignatureSuccessDialog from './SignatureSuccessDialog';
import type { SignatureVerificationProps } from './SignatureVerificationCard';

/**
 * Interruptor del botón "Solicitar cancelación". Apagado por decisión de producto: el botón no
 * se dibuja aunque el backend mande `canRequestCancellation` en true. El diálogo, el hook y el
 * endpoint siguen conectados, así que volver a mostrarlo es cambiar esta constante.
 * "Confirmar cancelación" no depende de ella: los documentos que ya estén en
 * `CANCELLATION_PENDING` se pueden seguir resolviendo.
 */
const IS_CANCELLATION_REQUEST_ENABLED = false;

export interface DocumentViewProps {
  /** Estados de la carga del detalle: la vista los dibuja, no los resuelve. */
  isLoading: boolean;
  /** Por qué falló la carga del detalle, o `null` si no falló. */
  loadError: DocumentLoadErrorKind | null;
  document: DocumentDetail | null;

  /** Archivo del documento (endpoint aparte del detalle). */
  file: {
    url: string | null;
    isLoading: boolean;
    isError: boolean;
    isRetrying: boolean;
    onRetry: () => void;
  };

  needsSimpleSignatureSetup: boolean;
  signing: DocumentSigningProps;
  /** Flujo de Didit; sólo para un firmante con firma BIOMETRIC (ver `DocumentSignaturePanel`). */
  biometric?: BiometricSigningProps;
  /** El firmante biométrico intentó firmar sin identidad verificada (ver `DocumentSignaturePanel`). */
  biometricIdentityRequired?: boolean;
  verification: SignatureVerificationProps;

  reject: {
    isFormOpen: boolean;
    reasonField: UseFormRegisterReturn;
    errorMessage?: string;
    isRejecting: boolean;
    onOpenForm: () => void;
    onCancelForm: () => void;
    onSubmit: FormEventHandler<HTMLFormElement>;
  };

  share: {
    status: ShareLinkStatus;
    publicUrl: string | null;
    onShare: () => void;
    onDismissFallback: () => void;
  };

  cancellation: {
    isRequestDialogOpen: boolean;
    isConfirmDialogOpen: boolean;
    isRequesting: boolean;
    isConfirming: boolean;
    onOpenRequestDialog: (open: boolean) => void;
    onOpenConfirmDialog: (open: boolean) => void;
    onRequest: () => void;
    onConfirm: () => void;
  };

  signatureRequiredDialog: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  };

  advancedSignatureDialog: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (values: AdvancedSignatureSubmitValues) => void;
    isConfirming: boolean;
  };

  /** Acuse de la firma recién registrada; cerrado mientras no se haya firmado en esta visita. */
  signatureSuccessDialog: {
    open: boolean;
    documentCompleted: boolean;
    onClose: () => void;
  };
}

/**
 * Composición visual del detalle de un documento: qué se dibuja y en qué orden, nada más.
 *
 * No obtiene datos, no declara estado ni decide reglas de negocio — todo eso vive en
 * `DocumentViewSection`, que le pasa datos y callbacks por props. Las piezas de la izquierda
 * (resumen, participantes, acciones) y la derecha (visor) son componentes individuales.
 */
export default function DocumentView({
  isLoading,
  loadError,
  document,
  file,
  needsSimpleSignatureSetup,
  signing,
  biometric,
  biometricIdentityRequired = false,
  verification,
  reject,
  share,
  cancellation,
  signatureRequiredDialog,
  advancedSignatureDialog,
  signatureSuccessDialog,
}: DocumentViewProps) {
  const [signingStep, setSigningStep] = useState<1 | 2 | 3>(1);
  const biometricAttemptId = biometric?.session?.attemptId;
  useEffect(() => { setSigningStep(1); }, [document?.id]);
  useEffect(() => { if (biometricAttemptId) setSigningStep(2); }, [document?.id, biometricAttemptId]);
  const inProgress = Boolean(document && [DocumentStatus.Created, DocumentStatus.PendingApproval, DocumentStatus.PendingSignature].includes(document.status));
  const isSigner = Boolean(document && (document.canSign || document.myRole === ParticipantRole.Signer));
  const guidedFiel = Boolean(inProgress && isSigner && document?.mySignatureType === SignatureType.Fiel);
  const guidedSimple = Boolean(inProgress && isSigner && document?.mySignatureType === SignatureType.Simple);
  const guidedBiometric = Boolean(inProgress && isSigner && document?.mySignatureType === SignatureType.BIOMETRIC);
  const guidedLegacy = Boolean(inProgress && isSigner && document?.mySignatureType === null);
  const guidedSigning = guidedFiel || guidedSimple || guidedBiometric || guidedLegacy;
  const blockedSigning = guidedSigning && !document?.canSign;
  const showSigningSteps = guidedSigning && !guidedLegacy && document?.myStatus !== ParticipantStatus.Signed;
  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Cargando documento...
      </div>
    );
  }

  /**
   * Sin permiso no es un fallo que se arregle esperando: se dice qué pasa y qué se puede hacer,
   * en vez del "Intenta de nuevo más tarde" que se mostraba para todo.
   */
  if (loadError === 'forbidden') {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2 text-center">
        <Lock className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium">
          No tienes permiso para ver este documento
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Tu rol no incluye la lectura de este documento en ninguna de tus
          cuentas. Si crees que deberías tener acceso, pídeselo a un
          administrador de su organización.
        </p>
      </div>
    );
  }

  if (loadError === 'not-found') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorAlert message={<>
          El documento no existe o fue eliminado.
        </>} />
      </div>
    );
  }

  if (loadError || !document) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorAlert message={<>
          No se pudo cargar el documento. Intenta de nuevo más tarde.
        </>} />
      </div>
    );
  }

  // Con todas las firmas el expediente es el mismo, termine o no la certificación; el resumen de
  // estado dice cuál de los tres es.
  if (isFullySignedDocumentStatus(document.status)) {
    return <>
      <CompletedDocumentView document={document} file={file} shareAction={<ShareDocumentLinkAction status={share.status} publicUrl={share.publicUrl} onShare={share.onShare} onDismissFallback={share.onDismissFallback} publicLink />} />
      <SignatureSuccessDialog open={signatureSuccessDialog.open} documentCompleted={signatureSuccessDialog.documentCompleted} onClose={signatureSuccessDialog.onClose} />
    </>;
  }

  const isNonSignerParticipant = document.myRole !== null && document.myRole !== ParticipantRole.Signer;
  const unfinished = [DocumentStatus.Rejected, DocumentStatus.Cancelled, DocumentStatus.Expired, DocumentStatus.CancellationPending].includes(document.status);
  const useStatusView = unfinished || (inProgress && !document.canSign && !document.canConfirmCancellation && (isNonSignerParticipant || document.myRole === null));
  if (useStatusView) {
    return <>
      <PendingParticipantDocumentView document={document} file={file} shareAction={<ShareDocumentLinkAction status={share.status} publicUrl={share.publicUrl} onShare={share.onShare} onDismissFallback={share.onDismissFallback} publicLink />} onConfirmCancellationClick={() => cancellation.onOpenConfirmDialog(true)} />
      <SignatureSuccessDialog open={signatureSuccessDialog.open} documentCompleted={signatureSuccessDialog.documentCompleted} onClose={signatureSuccessDialog.onClose} />
      <CancellationConfirmDialog open={cancellation.isConfirmDialogOpen} title="¿Confirmar la cancelación del documento?" description="Esta acción no se puede deshacer. El documento se marcará como cancelado para todos los participantes." confirmLabel="Confirmar cancelación" onOpenChange={cancellation.onOpenConfirmDialog} onConfirm={cancellation.onConfirm} confirming={cancellation.isConfirming} />
    </>;
  }

  return (
    <PageContainer className={guidedSigning
      ? 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-start xl:grid-cols-[minmax(0,1fr)_520px]'
      : 'grid grid-cols-1 gap-6 lg:grid-cols-[390px_minmax(0,1fr)] lg:items-start'}>
      {/* En la firma guiada los pasos se muestran directamente bajo el nombre del documento. */}
      <PageHeader className="lg:col-span-2" title={document.fileName} description={<>Solicitado por {document.creator}{guidedSigning && !guidedLegacy && ` · Método de firma: ${guidedFiel ? 'FIEL' : guidedBiometric ? 'biométrica' : 'simple'}`}</>} />
      {!guidedSigning && <div className="lg:col-span-2"><DocumentStatusSummary document={document} /></div>}
      {showSigningSteps && <ol aria-label="Progreso de firma" className="flex w-full flex-col items-start gap-3 text-sm font-medium text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:col-start-1">
        {(guidedFiel ? ['Revisar documento', 'Preparar FIEL', 'Confirmar firma'] : ['Revisar documento', 'Confirmar firma']).map((label, index) => {
          const completed = index + 1 < signingStep;
          const current = index + 1 === signingStep;
          return (
            <li key={label} aria-current={current ? 'step' : undefined} className="flex items-center gap-2">
              {index > 0 && <span aria-hidden className="mr-1 hidden h-px w-8 bg-border sm:block sm:w-10" />}
              <span aria-hidden className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs', completed ? 'bg-emerald-700 text-white' : current ? 'bg-[#3a5895] text-white' : 'bg-[#e2e6ec] text-[#495667] dark:bg-[#374151] dark:text-[#e5e7eb]')}>
                {completed ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
              </span>
              {completed && <span className="sr-only">Completado: </span>}
              <span className={cn(current && 'text-foreground')}>{label}</span>
            </li>
          );
        })}
      </ol>}
      {/**
       * En escritorio este panel se mantiene visible al revisar el PDF. Así la acción de firma no
       * se pierde al navegar un documento largo; en móvil vuelve a ser una columna normal.
       */}
      <aside className={`flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1 ${guidedSigning ? `lg:order-2 lg:col-start-2 ${showSigningSteps ? 'lg:row-start-3' : 'lg:row-start-2'}` : ''}`}>
        {!guidedSigning && <Card size="sm" className="gap-0 py-0 ring-0">
          <DocumentParticipantsCard participants={document.participants} />
        </Card>}

        {guidedSigning && <>
          {blockedSigning && (document.myStatus === ParticipantStatus.Signed ? <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 has-[>svg]:gap-x-2 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"><CircleCheck aria-hidden="true" /><AlertDescription className="text-emerald-900 dark:text-emerald-200">Tu firma ya quedó registrada. El proceso continúa a la espera de los demás participantes.</AlertDescription></Alert> : <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">{document.myStatus === ParticipantStatus.Pending ? 'Aún no es tu turno para firmar este documento.' : 'La firma no está disponible en este momento.'}</p>)}
          <fieldset disabled={blockedSigning} className={blockedSigning ? 'min-w-0 opacity-60' : 'min-w-0'}>
            {guidedFiel ? <GuidedFielSigning step={signingStep} onStepChange={setSigningStep} fileName={document.fileName} busy={signing.isRequestingLocation || signing.isSigning} locationError={signing.geoBlockedReason} onSubmit={advancedSignatureDialog.onSubmit} onReject={reject.onOpenForm} canReject={document.canReject} requiresVerification={document.requiresVerification} verificationConfirmed={document.verificationConfirmed} verification={verification} /> : guidedBiometric ? <GuidedBiometricSigning step={signingStep} onStepChange={setSigningStep} fileName={document.fileName} biometric={biometric} identityRequired={biometricIdentityRequired} requiresVerification={document.requiresVerification && !document.verificationConfirmed} verification={verification} canReject={document.canReject} onReject={reject.onOpenForm} /> : guidedSimple ? <GuidedSimpleSigning step={signingStep} onStepChange={setSigningStep} fileName={document.fileName} needsSetup={needsSimpleSignatureSetup} requiresVerification={document.requiresVerification && !document.verificationConfirmed} verification={verification} signing={signing} canReject={document.canReject} onReject={reject.onOpenForm} /> : <DocumentSignaturePanel needsSimpleSignatureSetup={needsSimpleSignatureSetup} requiresVerification={document.requiresVerification && !document.verificationConfirmed} canReject={document.canReject} verification={verification} signing={signing} onRejectClick={reject.onOpenForm} share={share} />}
          </fieldset>
          <div className="rounded-xl border bg-card p-4"><h2 className="font-medium">Participantes ({document.participants.length})</h2><DocumentParticipantsCard participants={document.participants} showStatus={false} /></div>
        </>}

        {/*
          Va antes del panel de firma y no después porque, cuando aparece, es LO ÚNICO que se
          puede hacer con el documento: mientras espera aprobación `canSign` viene en false desde
          el backend, así que los dos bloques nunca compiten por la atención.
        */}
        <DocumentApprovalActions
          documentId={document.id}
          documentStatus={document.status}
          myRole={document.myRole}
          myStatus={document.myStatus}
        />

        {document.canSign && !reject.isFormOpen && !guidedSigning && (
          <DocumentSignaturePanel
            needsSimpleSignatureSetup={needsSimpleSignatureSetup}
            requiresVerification={
              document.requiresVerification && !document.verificationConfirmed
            }
            canReject={document.canReject}
            verification={verification}
            signing={signing}
            biometric={biometric}
            biometricIdentityRequired={biometricIdentityRequired}
            onRejectClick={reject.onOpenForm}
            share={share}
          />
        )}

        {!blockedSigning && <DocumentStatusNotices
          documentStatus={document.status}
          myStatus={document.myStatus}
          canSign={document.canSign}
          canConfirmCancellation={document.canConfirmCancellation}
        />}

        {IS_CANCELLATION_REQUEST_ENABLED && document.canRequestCancellation && (
          <Button
            type="button"
            variant="destructive"
            onClick={() => cancellation.onOpenRequestDialog(true)}
          >
            Solicitar cancelación
          </Button>
        )}

        {document.canConfirmCancellation && (
          <Button
            type="button"
            variant="destructive"
            onClick={() => cancellation.onOpenConfirmDialog(true)}
          >
            Confirmar cancelación
          </Button>
        )}

        {!document.canSign && !guidedSigning && (
          <ShareDocumentLinkAction
            status={share.status}
            publicUrl={share.publicUrl}
            onShare={share.onShare}
            onDismissFallback={share.onDismissFallback}
          />
        )}
      </aside>

      <div aria-label="Vista previa del documento" className={`min-w-0 overflow-hidden ${guidedSigning ? `lg:col-start-1 ${showSigningSteps ? 'lg:row-start-3' : 'lg:row-start-2'}` : ''}`}>
        <DocumentPreviewPanel
          fileUrl={file.url}
          isLoading={file.isLoading}
          isError={file.isError}
          isRetrying={file.isRetrying}
          onRetry={file.onRetry}
          isBlocked={needsSimpleSignatureSetup}
        />
      </div>

      <Dialog open={document.canReject && reject.isFormOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Rechazar documento</DialogTitle>
            <DialogDescription>Explica el motivo por el que rechazas este documento.</DialogDescription>
          </DialogHeader>
          <RejectDocumentForm
            reasonField={reject.reasonField}
            errorMessage={reject.errorMessage}
            isRejecting={reject.isRejecting}
            onSubmit={reject.onSubmit}
            onCancel={reject.onCancelForm}
          />
        </DialogContent>
      </Dialog>

      <SignatureRequiredDialog
        open={signatureRequiredDialog.open}
        onOpenChange={signatureRequiredDialog.onOpenChange}
      />

      <SignatureSuccessDialog
        open={signatureSuccessDialog.open}
        documentCompleted={signatureSuccessDialog.documentCompleted}
        onClose={signatureSuccessDialog.onClose}
      />

      <AdvancedSignatureDialog
        open={advancedSignatureDialog.open}
        onOpenChange={advancedSignatureDialog.onOpenChange}
        onSubmit={advancedSignatureDialog.onSubmit}
        confirming={advancedSignatureDialog.isConfirming}
      />

      <CancellationConfirmDialog
        open={cancellation.isRequestDialogOpen}
        title="¿Solicitar cancelación del documento?"
        description="Se notificará a todos los firmantes. El documento quedará pendiente de su confirmación."
        confirmLabel="Solicitar cancelación"
        onOpenChange={cancellation.onOpenRequestDialog}
        onConfirm={cancellation.onRequest}
        confirming={cancellation.isRequesting}
      />

      <CancellationConfirmDialog
        open={cancellation.isConfirmDialogOpen}
        title="¿Confirmar la cancelación del documento?"
        description="Esta acción no se puede deshacer. El documento se marcará como cancelado para todos los participantes."
        confirmLabel="Confirmar cancelación"
        onOpenChange={cancellation.onOpenConfirmDialog}
        onConfirm={cancellation.onConfirm}
        confirming={cancellation.isConfirming}
      />
    </PageContainer>
  );
}
