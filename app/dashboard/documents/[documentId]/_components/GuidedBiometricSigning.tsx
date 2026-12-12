'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { StepProgress } from '@/components/step-progress';
import { ErrorAlert } from '@/components/ui/error-alert';
import BiometricSignaturePanel, { type BiometricSigningProps } from '@/components/biometric-signature/BiometricSignaturePanel';
import SignatureVerificationCard, { type SignatureVerificationProps } from './SignatureVerificationCard';
import { BIOMETRIC_IDENTITY_REQUIRED_MESSAGE, BIOMETRIC_IDENTITY_REQUIRED_TITLE } from './DocumentSignaturePanel';

interface Props {
  step: 1 | 2 | 3;
  onStepChange: (step: 1 | 2 | 3) => void;
  fileName: string;
  biometric?: BiometricSigningProps;
  identityRequired: boolean;
  requiresVerification: boolean;
  verification: SignatureVerificationProps;
  canReject: boolean;
  onReject: () => void;
}

export default function GuidedBiometricSigning({ step, onStepChange, fileName, biometric, identityRequired, requiresVerification, verification, canReject, onReject }: Props) {
  const busy = Boolean(biometric?.isStarting || biometric?.isRequestingLocation);
  return (
    <section aria-label="Firma guiada" className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <StepProgress step={step} total={2} label="Progreso de firma" />
      {step === 1 ? <>
        <h2 className="text-lg font-semibold">Revisa el documento</h2>
        <p className="text-sm text-muted-foreground">Lee el contenido y verifica que sea correcto. Cuando termines, continúa para confirmar tu firma.</p>
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" onClick={() => onStepChange(2)}>Continuar</Button>
          {canReject && <Button type="button" variant="outline" className="h-11 w-full border-destructive/50 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onReject}>Rechazar documento</Button>}
        </div>
      </> : <>
        <h2 className="text-lg font-semibold">Confirma tu firma</h2>
        <p className="text-sm text-muted-foreground">Estás por firmar <strong className="text-foreground">{fileName}</strong> con tu firma biométrica.</p>
        {requiresVerification ? <SignatureVerificationCard {...verification} inline /> : <>
          {identityRequired && <ErrorAlert title={BIOMETRIC_IDENTITY_REQUIRED_TITLE} message={<><p>{BIOMETRIC_IDENTITY_REQUIRED_MESSAGE}</p><Link href="/dashboard/personal-documents/identity" className="font-medium underline underline-offset-3">Verificar mi identidad</Link></>} />}
          {biometric && <BiometricSignaturePanel {...biometric} />}
        </>}
        <Button type="button" variant="outline" className="h-11 w-full" disabled={busy} onClick={() => onStepChange(1)}>Volver a revisar</Button>
      </>}
    </section>
  );
}
