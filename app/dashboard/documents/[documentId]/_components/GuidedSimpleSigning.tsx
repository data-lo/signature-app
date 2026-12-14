'use client';

import Link from 'next/link';
import { MapPinned, Signature } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { StepProgress } from '@/components/step-progress';
import { GEOLOCATION_ERROR_MESSAGES, GEOLOCATION_PERMISSION_INSTRUCTION } from '@/lib/hooks/geolocation-error-messages';
import SignatureVerificationCard, { type SignatureVerificationProps } from './SignatureVerificationCard';
import type { DocumentSigningProps } from './DocumentSignaturePanel';

interface Props {
  step: 1 | 2 | 3;
  onStepChange: (step: 1 | 2 | 3) => void;
  fileName: string;
  needsSetup: boolean;
  requiresVerification: boolean;
  verification: SignatureVerificationProps;
  signing: DocumentSigningProps;
  canReject: boolean;
  onReject: () => void;
}

export default function GuidedSimpleSigning({ step, onStepChange, fileName, needsSetup, requiresVerification, verification, signing, canReject, onReject }: Props) {
  const busy = signing.isSigning || signing.isRequestingLocation;
  return (
    <section aria-label="Firma guiada" className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <StepProgress step={step} total={2} label="Progreso de firma" />
      {step === 1 ? <>
        <h2 className="text-lg font-semibold">Revisa el documento</h2>
        <p className="text-sm text-muted-foreground">Lee el contenido y verifica que sea correcto. Cuando termines, continúa para confirmar tu firma.</p>
        {needsSetup && <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <AlertDescription className="text-amber-900 dark:text-amber-200">Configura tu firma simple antes de continuar.</AlertDescription>
        </Alert>}
        {needsSetup && <Link href="/dashboard/personal-documents/identity" className={buttonVariants({ variant: 'outline', className: 'h-11 w-full' })}>Configurar mi firma</Link>}
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" disabled={needsSetup} onClick={() => onStepChange(2)}>Continuar</Button>
          {canReject && <Button type="button" variant="outline" className="h-11 w-full border-destructive/50 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onReject}>Rechazar documento</Button>}
        </div>
      </> : <>
        <h2 className="text-lg font-semibold">Confirma tu firma</h2>
        <p className="text-sm text-muted-foreground">Estás por firmar <strong className="text-foreground">{fileName}</strong> con tu firma simple.</p>
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <MapPinned aria-hidden="true" />
            <AlertDescription className="text-amber-900 dark:text-amber-200">Al confirmar, pediremos tu ubicación como evidencia para completar la firma.</AlertDescription>
        </Alert>
        {signing.geoBlockedReason && <ErrorAlert message={signing.geoBlockedReason === GEOLOCATION_ERROR_MESSAGES['permission-denied'] ? GEOLOCATION_PERMISSION_INSTRUCTION : `No se puede firmar sin tu ubicación: ${signing.geoBlockedReason}.`} />}
        {requiresVerification ? <SignatureVerificationCard {...verification} inline /> : <>
          <Button type="button" className="h-11 w-full text-base font-semibold" disabled={busy || needsSetup} onClick={signing.onSign}>
            <Signature aria-hidden="true" />{signing.isRequestingLocation ? 'Obteniendo ubicación...' : signing.isSigning ? 'Firmando...' : 'Firmar'}
          </Button>
        </>}
        <Button type="button" variant="outline" className="h-11 w-full" disabled={busy} onClick={() => onStepChange(1)}>Volver a revisar</Button>
      </>}
    </section>
  );
}
