'use client';

import { useEffect, useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import { buildCreateDocumentSections } from '../_section-rules';
import { buildCreateDocumentProgress } from '../_section-progress';
import { createDocumentSignaturesSchema, SIGNATURE_POSITION_REQUIRED_TITLE } from '../_schemas';
import { useDocumentFileSelection } from '../_hooks/useDocumentFileSelection';
import { useCreateDocumentForm } from '../_hooks/useCreateDocumentForm';
import { useCreatedDocuments } from '../_hooks/useCreatedDocuments';
import DocumentUploadSection from './DocumentUploadSection';
import DocumentConfigurationSection from './DocumentConfigurationSection';
import DocumentParticipantsSection from './DocumentParticipantsSection';
import DocumentSignaturePlacementSection from './DocumentSignaturePlacementSection';
import DocumentRequestSummary from './DocumentRequestSummary';
import CreatedDocumentsSection from './CreatedDocumentsSection';
import DocumentSentDialog from './DocumentSentDialog';
import DocumentUploadProgress, {
  uploadStatusLabel,
} from './DocumentUploadProgress';
import SmartSearchCard from './SmartSearchCard';
import InsufficientBiometricCreditsAlert from './InsufficientBiometricCreditsAlert';
import { Form } from '@/components/form/form';
import { StepProgress } from '@/components/step-progress';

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

const STEPS = [
  { label: 'Documento', title: 'Carga el documento', description: 'Selecciona el PDF que quieres enviar a firma.' },
  { label: 'Firma', title: 'Configura la firma', description: 'Elige cómo firmarán los participantes.' },
  { label: 'Participantes', title: 'Añade participantes', description: 'Agrega a las personas y arrastra el nombre de cada firmante a su lugar en el documento.' },
  { label: 'Revisar', title: 'Revisa la solicitud', description: 'Comprueba los datos antes de enviar el documento.' },
] as const;

/** Flujo guiado con el visor del documento disponible durante toda la preparación. */
export default function CreateDocumentView({
  trackDocumentsCount = true,
  showCreatedDocuments = true,
}: CreateDocumentViewProps = {}) {
  const [isSentDialogOpen, setIsSentDialogOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [attemptedStep, setAttemptedStep] = useState<number | null>(null);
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
      setIsSentDialogOpen(true);
    },
    onInvalid: () => setStep(2),
  });
  const createdDocuments = useCreatedDocuments({ trackDocumentsCount });
  const formValues = useWatch({ control: createDocumentForm.form.control });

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
  });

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
  });

  const completion = [
    progress.upload.isComplete,
    progress.configuration.isComplete,
    progress.participants.isComplete && progress.signaturePlacement.isComplete &&
      createDocumentSignaturesSchema.safeParse(formValues).success,
  ];
  const canContinue = completion.slice(0, step + 1).every(Boolean);

  async function handleContinue() {
    if (!canContinue) {
      setAttemptedStep(step);
      if (step === 2) await createDocumentForm.form.trigger('collaborators');
      return;
    }
    setAttemptedStep(null);
    setStep(step + 1);
  }

  return (
    <PageContainer>
      <PageHeader {...DASHBOARD_PAGES.documentCreate} />

      <Form
        onSubmit={(event) => {
          if (step !== 3) {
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
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-2">
          <section aria-labelledby="create-step-title" className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <StepProgress step={step + 1} total={STEPS.length} label="Progreso de la solicitud" />
            <h2 id="create-step-title" className="mt-3 text-lg font-semibold tracking-tight text-foreground">{STEPS[step].title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{STEPS[step].description}</p>

            <div className="mt-5" hidden={step !== 0}>
              <DocumentUploadSection state={sections.upload} file={fileSelection.file} onFileSelected={fileSelection.select} onLoadingChange={fileSelection.setLoading} />
            </div>
            <div className="mt-5" hidden={step !== 1}>
              <DocumentConfigurationSection state={sections.configuration} control={createDocumentForm.form.control} />
            </div>
            <div className="mt-5" hidden={step !== 2}>
              <div className="mb-4">
                <p className="text-xs font-semibold tracking-wide text-primary">1. PARTICIPANTES Y TESTIGOS</p>
              </div>
              <DocumentParticipantsSection state={sections.participants} control={createDocumentForm.form.control} onLocateSignature={showSignaturePlacement} canLocateSignature={sections.signaturePlacement.isEnabled} />
            </div>
            <div className="mt-5" hidden={step !== 3}>
              <SmartSearchCard control={createDocumentForm.form.control} isAvailable={createDocumentForm.isDocumentIndexingEnabled} />
              <div className="mt-4 space-y-3">
                <ErrorAlert title={SIGNATURE_POSITION_REQUIRED_TITLE} message={progress.signaturePlacement.missingMessage} />
                <InsufficientBiometricCreditsAlert credits={createDocumentForm.insufficientBiometricCredits} />
                {sections.submission.hasError && <ErrorAlert message={sections.submission.errorMessage} />}
              </div>
            </div>

            {step < 3 && attemptedStep === step && !canContinue && (
              <div className="mt-4">
                <ErrorAlert message={step === 0 ? 'Carga un documento para continuar.' : step === 1 ? !createDocumentForm.signatureType ? 'Selecciona el tipo de firma para continuar.' : 'Selecciona el usuario que aprobará el documento.' : progress.signaturePlacement.missingMessage ? `Completa los datos de los participantes. ${progress.signaturePlacement.missingMessage}` : 'Completa los datos de los participantes para continuar.'} />
              </div>
            )}
            {step === 3 && !sections.submission.isEnabled && !sections.submission.isLoading && (
              <p className="mt-4 text-sm text-muted-foreground">Completa el documento, la configuración y las firmas pendientes para enviar.</p>
            )}

            <div className="mt-5 flex flex-col gap-3 border-t pt-4">
              {step < 3 ? (
                <Button key="continue" type="button" className="h-11 w-full" onClick={(event) => { event.preventDefault(); void handleContinue(); }}>Continuar</Button>
              ) : (
                <Button key="submit" type="submit" className="h-11 w-full" disabled={!sections.submission.isEnabled}>
                  {sections.submission.isLoading
                    ? createDocumentForm.uploadProgress === null ? 'Enviando solicitud...' : uploadStatusLabel(createDocumentForm.uploadProgress)
                    : 'Enviar solicitud de firma'}
                </Button>
              )}
              {step > 0 && (
                <Button type="button" variant="outline" className="h-11 w-full border-primary text-primary hover:bg-primary/5 hover:text-primary" onClick={() => { setAttemptedStep(null); setStep(step - 1); }}>
                  Volver
                </Button>
              )}
            </div>
            {step === 3 && sections.submission.isLoading && createDocumentForm.uploadProgress !== null && (
              <DocumentUploadProgress percent={createDocumentForm.uploadProgress} />
            )}
          </section>

          <DocumentRequestSummary summary={progress.summary} />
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
