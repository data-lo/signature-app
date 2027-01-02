'use client';

import { ActionFooter } from '@/components/ui/action-footer';
import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import DocumentInfoBar from '../../_components/DocumentInfoBar';
import { buildCreateDocumentSections } from '../_section-rules';
import { buildCreateDocumentProgress } from '../_section-progress';
import { createDocumentSignaturesSchema, documentParticipantsSchema, isValidOptionalTaxId, SIGNATURE_POSITION_REQUIRED_TITLE } from '../_schemas';
import { useDocumentFileSelection } from '../_hooks/useDocumentFileSelection';
import { useCreateDocumentForm } from '../_hooks/useCreateDocumentForm';
import { useCreatedDocuments } from '../_hooks/useCreatedDocuments';
import DocumentUploadSection from './DocumentUploadSection';
import DocumentConfigurationSection from './DocumentConfigurationSection';
import DocumentParticipantsSection from './DocumentParticipantsSection';
import SignaturePlacementPanel from './SignaturePlacementPanel';
import SignaturePlacementProvider from './SignaturePlacementProvider';
import DocumentSignaturePlacementSection from './DocumentSignaturePlacementSection';
import CreatedDocumentsSection from './CreatedDocumentsSection';
import DocumentSentDialog from './DocumentSentDialog';
import DocumentReviewSummary from './DocumentReviewSummary';
import { uploadStatusLabel } from './DocumentUploadProgress';
import SmartSearchCard from './SmartSearchCard';
import InsufficientBiometricCreditsAlert from './InsufficientBiometricCreditsAlert';
import { Form } from '@/components/form/form';
import { StepProgress } from '@/components/step-progress';
import { cn } from '@/lib/utils';

interface CreateDocumentViewProps {
  /**
   * Bug corregido: cuando se renderiza dentro de la sección "visible pero deshabilitada" de
   * CreateDocumentGuard (onboarding incompleto), este componente igual se monta y hace fetch
   * (para mostrar contenido real, no un placeholder vacío) — pero sin esto, ese fetch también
   * publicaba el conteo en DocumentsCountContext, lo que hacía aparecer el badge "DOCUMENTOS:N"
   * clickeable en la navegación (fuera del wrapper `inert`) para un usuario que la pantalla
   * todavía está bloqueando. `false` solo suprime esa publicación al contexto global; la
   * consulta y la tabla dentro de esta vista siguen funcionando igual.
   */
  trackDocumentsCount?: boolean;
  /** Cuando es `false`, oculta la tabla de documentos creados bajo el formulario: esa lista ya
   * se puede consultar en el listado de documentos, con el recorte "Creados por mí". */
  showCreatedDocuments?: boolean;
}

const STEPS = ['document', 'signature', 'participants', 'placement', 'review'] as const;
const PARTICIPANTS_STEP = 2;
const PLACEMENT_STEP = 3;
const REVIEW_STEP = 4;

/** Flujo guiado con el visor del documento disponible durante toda la preparación. */
export default function CreateDocumentView({
  trackDocumentsCount = true,
  showCreatedDocuments = true,
}: CreateDocumentViewProps = {}) {
  const t = useTranslations('documentCreate');
  const tNavigation = useTranslations('navigation');
  const tr = useTranslate();
  const [isSentDialogOpen, setIsSentDialogOpen] = useState(false);
  const [sentDocument, setSentDocument] = useState<{ id: string; requiresApproval: boolean } | null>(null);
  const [step, setStep] = useState(0);
  const [attemptedStep, setAttemptedStep] = useState<number | null>(null);
  const [isParticipantEditorOpen, setIsParticipantEditorOpen] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  function changeStep(nextStep: number) {
    setStep(nextStep);
    setAttemptedStep(null);
  }

  const fileSelection = useDocumentFileSelection();
  const createDocumentForm = useCreateDocumentForm({
    file: fileSelection.file,
    // `onSubmitted` ya significa "el envío salió bien" (limpia el archivo cargado), así que es
    // el punto natural para abrir la confirmación sin cambiar el contrato de los hooks.
    onSubmitted: ({ document, requiresApproval }) => {
      setSentDocument({ id: document.id, requiresApproval });
      fileSelection.clear();
      changeStep(0);
      setIsParticipantEditorOpen(false);
      setIsSentDialogOpen(true);
    },
    onInvalid: () => {
      const invalidStep = completion.findIndex((complete) => !complete);
      changeStep(invalidStep === -1 ? PARTICIPANTS_STEP : invalidStep);
    },
  });
  const createdDocuments = useCreatedDocuments({ trackDocumentsCount });
  const formValues = useWatch({ control: createDocumentForm.form.control });
  const collaborators = createDocumentForm.form.getValues('collaborators');

  const progress = buildCreateDocumentProgress({
    hasFile: fileSelection.file !== null,
    isFileLoading: fileSelection.isLoading,
    fileName: fileSelection.file?.name,
    pageCount: fileSelection.pageCount,
    signatureType: createDocumentForm.signatureType,
    requiresApproval: createDocumentForm.requiresApproval,
    reviewerUserId: createDocumentForm.reviewerUserId,
    signerCount: createDocumentForm.signerCount,
    witnessCount: createDocumentForm.witnessCount,
    signersWithoutPosition: createDocumentForm.signersWithoutPosition,
  }, tr);

  const sections = buildCreateDocumentSections({
    hasFile: fileSelection.file !== null,
    isFileLoading: fileSelection.isLoading,
    participantsErrorMessage: createDocumentForm.participantsErrorMessage,
    isReadyToSubmit: progress.isReadyToSubmit,
    isSubmitting: createDocumentForm.createDocumentSignaturesMutation.isPending,
    submitErrorMessage: createDocumentForm.submitErrorMessage,
    showCreatedDocuments,
    isLoadingCreatedDocuments: createdDocuments.createdDocumentsQuery.isLoading,
    createdDocumentsErrorMessage: createdDocuments.errorMessage,
  }, tr);

  const completion = [
    progress.upload.isComplete,
    progress.configuration.isComplete,
    progress.participants.isComplete && !isParticipantEditorOpen &&
      documentParticipantsSchema.safeParse({ collaborators }).success &&
      (createDocumentForm.signatureType !== 'ADVANCED' || collaborators.every((participant) => participant.collaboratorType !== 'SIGNER' || isValidOptionalTaxId(participant.signerTaxId ?? ''))),
    progress.signaturePlacement.isComplete && createDocumentSignaturesSchema.safeParse(formValues).success,
  ];
  const canContinue = completion.slice(0, step + 1).every(Boolean);

  let continueError: string | undefined;
  if (attemptedStep === step && !canContinue && step < REVIEW_STEP) {
    switch (step) {
      case 0:
        continueError = t('continueErrors.upload');
        break;
      case 1:
        continueError = t(createDocumentForm.signatureType ? 'continueErrors.reviewer' : 'continueErrors.signatureType');
        break;
      case PARTICIPANTS_STEP:
        continueError = t(isParticipantEditorOpen ? 'continueErrors.participantEditor' : progress.participants.isComplete ? 'continueErrors.participants' : 'validation.atLeastOneSigner');
        break;
      case PLACEMENT_STEP:
        continueError = progress.signaturePlacement.missingMessage ?? t('continueErrors.participants');
        break;
    }
  }

  function handleContinue() {
    if (!canContinue) {
      setAttemptedStep(step);
      return;
    }
    changeStep(step + 1);
  }

  return (
    <PageContainer className="@container/document-create pt-0 md:pt-0">
      <DocumentInfoBar>
        <h1 className="sr-only">{tNavigation('signatureFlow')}</h1>
        <p className="text-sm text-muted-foreground">
          {tNavigation('pages.documentCreate')}
        </p>
      </DocumentInfoBar>

      <SignaturePlacementProvider
        control={createDocumentForm.form.control}
        getValues={createDocumentForm.form.getValues}
        setValue={createDocumentForm.form.setValue}
        editable={step === PLACEMENT_STEP}
        onFocusPreview={() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      >
        <Form
          onSubmit={(event) => {
            if (step !== REVIEW_STEP) {
              event.preventDefault();
              return;
            }
            createDocumentForm.handleSubmit(event);
          }}
          className="mt-6 grid min-w-0 grid-cols-1 items-start gap-6 @min-[960px]/document-create:grid-cols-[minmax(0,60fr)_minmax(0,40fr)]"
        >
          <div className="relative flex min-w-0 flex-col gap-4 @min-[960px]/document-create:col-start-2 @min-[960px]/document-create:row-start-1 @min-[960px]/document-create:max-h-[calc(100vh-3rem)] @min-[960px]/document-create:overflow-y-auto">
            <section aria-labelledby="create-step-title" className={cn('border border-border bg-card shadow-sm', step > 0 ? 'rounded-2xl p-6 sm:p-8' : 'rounded-xl p-5 sm:p-6')}>
              <StepProgress step={step + 1} total={STEPS.length} label={t('progressLabel')} />
              <h2 id="create-step-title" className={cn('font-semibold tracking-tight text-foreground', step > 0 ? 'mt-5 text-xl leading-snug sm:text-[22px]' : 'mt-3 text-lg')}>{t(`steps.${STEPS[step]}.title`)}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`steps.${STEPS[step]}.description`)}</p>

              <div className="mt-5" hidden={step !== 0}>
                <DocumentUploadSection state={sections.upload} file={fileSelection.file} onFileSelected={fileSelection.select} onLoadingChange={fileSelection.setLoading} />
              </div>
              <div className="mt-6" hidden={step !== 1}>
                <DocumentConfigurationSection state={sections.configuration} control={createDocumentForm.form.control} />
              </div>
              <div className="mt-6" hidden={step !== PARTICIPANTS_STEP}>
                <DocumentParticipantsSection state={sections.participants} control={createDocumentForm.form.control} onEditorOpenChange={setIsParticipantEditorOpen} />
              </div>
              {step === PLACEMENT_STEP && <SignaturePlacementPanel />}
              {step === REVIEW_STEP && <DocumentReviewSummary control={createDocumentForm.form.control} file={fileSelection.file} pageCount={fileSelection.pageCount} />}
              <div className="mt-5" hidden={step !== REVIEW_STEP}>
                <SmartSearchCard control={createDocumentForm.form.control} isAvailable={createDocumentForm.isDocumentIndexingEnabled} />
                <div className="mt-4 space-y-3">
                  <ErrorAlert title={tr(SIGNATURE_POSITION_REQUIRED_TITLE)} message={progress.signaturePlacement.missingMessage} />
                  <InsufficientBiometricCreditsAlert credits={createDocumentForm.insufficientBiometricCredits} />
                  {sections.submission.hasError && <ErrorAlert message={sections.submission.errorMessage} />}
                </div>
              </div>

              {continueError && (
                <div className="mt-4">
                  <ErrorAlert message={continueError} />
                </div>
              )}
              {step === REVIEW_STEP && !sections.submission.isEnabled && !sections.submission.isLoading && (
                <p className="mt-4 text-sm text-muted-foreground">{t('submitHint')}</p>
              )}

              <ActionFooter className="mt-6">
                {step > 0 && (
                  <Button type="button" variant="ghost" disabled={sections.submission.isLoading} onClick={() => changeStep(step - 1)}>
                    <ArrowLeft aria-hidden="true" />
                    {t('back')}
                  </Button>
                )}
                {step < REVIEW_STEP ? (
                  <Button key="continue" type="button" className="ml-auto" disabled={(step === PLACEMENT_STEP && !canContinue) || (step === PARTICIPANTS_STEP && isParticipantEditorOpen)} onClick={(event) => { event.preventDefault(); handleContinue(); }}>
                    {t('continue')}
                  </Button>
                ) : (
                  <Button fitLabel isLoading={sections.submission.isLoading} loadingText={createDocumentForm.uploadProgress === null ? t('sending') : uploadStatusLabel(createDocumentForm.uploadProgress, tr)} key="submit" type="submit" className="ml-auto" disabled={!sections.submission.isEnabled}>
                    {t('submit')}
                  </Button>
                )}
              </ActionFooter>
            </section>
          </div>

          <div
            id="document-create-preview"
            ref={previewRef}
            className="min-w-0 scroll-mt-4 @min-[960px]/document-create:sticky @min-[960px]/document-create:top-4 @min-[960px]/document-create:col-start-1 @min-[960px]/document-create:row-start-1"
          >
            <DocumentSignaturePlacementSection
              state={sections.signaturePlacement}
              file={fileSelection.file}
              onPageCountChange={fileSelection.setPageCount}
              editable={step === PLACEMENT_STEP}
            />
          </div>
        </Form>
      </SignaturePlacementProvider>

      <CreatedDocumentsSection
        state={sections.createdDocuments}
        documents={createdDocuments.createdDocumentsQuery.data}
        page={createdDocuments.page}
        pageSize={createdDocuments.pageSize}
        isChangingPage={createdDocuments.isChangingPage}
        onPageChange={createdDocuments.setPage}
      />

      <DocumentSentDialog
        open={isSentDialogOpen}
        onOpenChange={setIsSentDialogOpen}
        documentId={sentDocument?.id ?? ''}
        requiresApproval={sentDocument?.requiresApproval ?? false}
      />
    </PageContainer>
  );
}
