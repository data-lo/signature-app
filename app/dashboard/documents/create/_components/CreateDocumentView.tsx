'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { ArrowLeft, CheckCircle2, FileSearchCorner } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import { buildCreateDocumentSections } from '../_section-rules';
import { buildCreateDocumentProgress } from '../_section-progress';
import { createDocumentSignaturesSchema, documentParticipantsSchema, isValidOptionalTaxId, SIGNATURE_POSITION_REQUIRED_TITLE } from '../_schemas';
import { useDocumentFileSelection } from '../_hooks/useDocumentFileSelection';
import { useCreateDocumentForm } from '../_hooks/useCreateDocumentForm';
import { useCreatedDocuments } from '../_hooks/useCreatedDocuments';
import DocumentUploadSection from './DocumentUploadSection';
import DocumentConfigurationSection from './DocumentConfigurationSection';
import DocumentParticipantsSection from './DocumentParticipantsSection';
import CollaboratorAvatar from './CollaboratorAvatar';
import DocumentSignaturePlacementSection from './DocumentSignaturePlacementSection';
import CreatedDocumentsSection from './CreatedDocumentsSection';
import DocumentSentDialog from './DocumentSentDialog';
import DocumentUploadProgress, {
  uploadStatusLabel,
} from './DocumentUploadProgress';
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
  const tr = useTranslate();
  const [isSentDialogOpen, setIsSentDialogOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [attemptedStep, setAttemptedStep] = useState<number | null>(null);
  const [isParticipantEditorOpen, setIsParticipantEditorOpen] = useState(false);
  const [highlightedSigner, setHighlightedSigner] = useState<number | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const highlightTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (highlightTimeout.current) clearTimeout(highlightTimeout.current);
  }, []);

  function showSignaturePlacement(index: number) {
    previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setHighlightedSigner(index);
    if (highlightTimeout.current) clearTimeout(highlightTimeout.current);
    highlightTimeout.current = setTimeout(() => setHighlightedSigner(null), 4000);
  }
  const fileSelection = useDocumentFileSelection();
  const createDocumentForm = useCreateDocumentForm({
    file: fileSelection.file,
    // `onSubmitted` ya significa "el envío salió bien" (limpia el archivo cargado), así que es
    // el punto natural para abrir la confirmación sin cambiar el contrato de los hooks.
    onSubmitted: () => {
      fileSelection.clear();
      setStep(0);
      setAttemptedStep(null);
      setIsParticipantEditorOpen(false);
      setIsSentDialogOpen(true);
    },
    onInvalid: () => {
      const invalidStep = completion.findIndex((complete) => !complete);
      setStep(invalidStep === -1 ? PARTICIPANTS_STEP : invalidStep);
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
    setAttemptedStep(null);
    setStep(step + 1);
    if (step === PARTICIPANTS_STEP) previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <PageContainer>
      <PageHeader {...DASHBOARD_PAGES.documentCreate} />

      <Form
        onSubmit={(event) => {
          if (step !== REVIEW_STEP) {
            event.preventDefault();
            return;
          }
          createDocumentForm.handleSubmit(event);
        }}
        className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2"
      >
        <div ref={previewRef} className="min-w-0 scroll-mt-4 lg:sticky lg:top-4 lg:col-start-1">
          <DocumentSignaturePlacementSection
            state={sections.signaturePlacement}
            file={fileSelection.file}
            control={createDocumentForm.form.control}
            getValues={createDocumentForm.form.getValues}
            setValue={createDocumentForm.form.setValue}
            onPageCountChange={fileSelection.setPageCount}
            highlightedSigner={highlightedSigner}
            editable={step === PLACEMENT_STEP}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-2">
          <section aria-labelledby="create-step-title" className={cn('border border-border bg-card shadow-sm', step === 1 || step === PARTICIPANTS_STEP ? 'rounded-2xl p-6 sm:p-8' : 'rounded-xl p-5 sm:p-6')}>
            <StepProgress step={step + 1} total={STEPS.length} label={t('progressLabel')} />
            <h2 id="create-step-title" className={cn('font-semibold tracking-tight text-foreground', step === 1 || step === PARTICIPANTS_STEP ? 'mt-5 text-xl leading-snug sm:text-[22px]' : 'mt-3 text-lg')}>{t(`steps.${STEPS[step]}.title`)}</h2>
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
            {step === PLACEMENT_STEP && (
              <div className="mt-5 divide-y divide-border/70 rounded-xl border border-border">
                {collaborators.map((participant, index) => participant.collaboratorType === 'SIGNER' && (
                  <div key={index} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <CollaboratorAvatar participant={participant} />
                    <div className="min-w-0 flex-1 basis-32">
                      <p className="break-words text-sm font-semibold">{`${participant.firstName} ${participant.lastName}`}</p>
                      <p className="mt-1 break-all text-xs text-muted-foreground">{participant.email}</p>
                    </div>
                    <Button type="button" variant="ghost" className={cn('ml-auto h-9 gap-1.5', participant.signatures.length ? 'text-emerald-700 dark:text-emerald-400' : 'text-primary')} onClick={() => showSignaturePlacement(index)} aria-label={t('participants.locateSignatureOf', { name: `${participant.firstName} ${participant.lastName}`, status: t(participant.signatures.length ? 'participants.placedLower' : 'participants.unplacedLower') })}>
                      {participant.signatures.length ? <CheckCircle2 aria-hidden="true" className="size-4" /> : <FileSearchCorner aria-hidden="true" className="size-4" />}
                      {t(participant.signatures.length ? 'participants.placed' : 'participants.locateSignature')}
                    </Button>
                  </div>
                ))}
              </div>
            )}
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

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-border/70 pt-5">
              {step > 0 && (
                <Button type="button" variant="ghost" className="h-11 gap-2 rounded-xl px-3 text-muted-foreground hover:text-foreground" onClick={() => { setAttemptedStep(null); setStep(step - 1); }}>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  {t('back')}
                </Button>
              )}
              {step < REVIEW_STEP ? (
                <Button key="continue" type="button" className="ml-auto min-h-11 min-w-0 flex-1 rounded-xl px-4 py-2 font-semibold whitespace-normal sm:max-w-[164px]" onClick={(event) => { event.preventDefault(); handleContinue(); }}>
                  {t('continue')}
                </Button>
              ) : (
                <Button key="submit" type="submit" className="ml-auto min-h-11 min-w-0 flex-1 rounded-xl px-4 py-2 font-semibold whitespace-normal sm:max-w-[260px]" disabled={!sections.submission.isEnabled}>
                  {sections.submission.isLoading
                    ? createDocumentForm.uploadProgress === null ? t('sending') : uploadStatusLabel(createDocumentForm.uploadProgress, tr)
                    : t('submit')}
                </Button>
              )}
            </div>
            {step === REVIEW_STEP && sections.submission.isLoading && createDocumentForm.uploadProgress !== null && (
              <DocumentUploadProgress percent={createDocumentForm.uploadProgress} />
            )}
          </section>
        </div>

      </Form>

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
      />
    </PageContainer>
  );
}
