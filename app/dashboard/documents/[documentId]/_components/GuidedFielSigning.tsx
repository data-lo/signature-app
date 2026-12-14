'use client';

import { useState } from 'react';
import { MapPinned, Signature } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Button } from '@/components/ui/button';
import { StepProgress } from '@/components/step-progress';
import { TextField } from '@/components/form/text-field';
import type { AdvancedSignatureSubmitValues } from './AdvancedSignatureDialog';
import EfirmaFilePicker from './EfirmaFilePicker';
import SignatureVerificationCard, { type SignatureVerificationProps } from './SignatureVerificationCard';

interface Props {
  step: 1 | 2 | 3;
  onStepChange: (step: 1 | 2 | 3) => void;
  fileName: string;
  busy: boolean;
  locationError: string | null;
  onSubmit: (values: AdvancedSignatureSubmitValues) => void;
  onReject: () => void;
  canReject: boolean;
  requiresVerification?: boolean;
  verificationConfirmed?: boolean;
  verification?: SignatureVerificationProps;
}

/** Flujo de FIEL: los archivos y la contraseña permanecen sólo en memoria durante la visita. */
export default function GuidedFielSigning({ step, onStepChange: setStep, fileName, busy, locationError, onSubmit, onReject, canReject, requiresVerification = false, verificationConfirmed = false, verification }: Props) {
  const [cerFile, setCerFile] = useState<File | null>(null);
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function clearErrorIfComplete(cer: File | null, key: File | null, value: string) {
    if (cer && key && value.trim()) setError('');
  }

  function prepare() {
    if (!cerFile || !keyFile || !password.trim()) {
      setError('Adjunta tu certificado, llave privada y contraseña.');
      return;
    }
    setError('');
    setStep(3);
  }

  return (
    <section aria-label="Firma guiada" className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <StepProgress step={step} total={3} label="Progreso de firma" />
      {step === 1 && <>
        <h2 className="text-lg font-semibold">Revisa el documento</h2>
        <p className="text-sm text-muted-foreground">Lee el contenido y verifica que sea correcto. Cuando termines, continúa para preparar tu firma.</p>
        <p className="border-t pt-4 text-sm text-muted-foreground">Asegúrate de contar con tu e.firma vigente antes de continuar.</p>
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" onClick={() => setStep(2)}>Continuar</Button>
          {canReject && <Button type="button" variant="outline" className="h-11 w-full border-destructive/50 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onReject}>Rechazar documento</Button>}
        </div>
      </>}
      {step >= 2 && <div hidden={step !== 2} className={step === 2 ? 'flex flex-col gap-4' : ''}>
        <h2 className="text-lg font-semibold">Prepara tu FIEL</h2>
        <p className="text-sm text-muted-foreground">Selecciona tus archivos e ingresa la contraseña de tu llave privada.</p>
        <div><p className="mb-1 text-sm font-medium">Certificado (.cer)</p><EfirmaFilePicker extension="cer" fileLabel="certificado" onFileSelected={(file) => { setCerFile(file); clearErrorIfComplete(file, keyFile, password); }} /></div>
        <div><p className="mb-1 text-sm font-medium">Llave privada (.key)</p><EfirmaFilePicker extension="key" fileLabel="llave privada" onFileSelected={(file) => { setKeyFile(file); clearErrorIfComplete(cerFile, file, password); }} /></div>
        <TextField id="guided-fiel-password" label="Contraseña de la llave privada" type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); clearErrorIfComplete(cerFile, keyFile, e.target.value); }} className="h-11 rounded-lg border-[#d1d1d1] bg-white px-4 pr-12 text-base text-[#202733] placeholder:text-[#777] md:text-base dark:bg-white" />
        <ErrorAlert message={error} className="has-[>svg]:gap-x-2" />
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" onClick={prepare}>Continuar</Button>
          <Button type="button" variant="outline" className="h-11 w-full" onClick={() => { setCerFile(null); setKeyFile(null); setPassword(''); setError(''); setStep(1); }}>Volver a revisar</Button>
        </div>
      </div>}
      {step === 3 && <>
        {requiresVerification && !verificationConfirmed ? <>
          <h2 className="text-lg font-semibold">Verifica el código de seguridad</h2>
          {verification && <SignatureVerificationCard {...verification} inline verificationOnly />}
          <Button type="button" variant="outline" className="h-11 w-full" disabled={verification?.isVerifyingCode || verification?.isRequestingCode} onClick={() => setStep(2)}>Volver a mi FIEL</Button>
        </> : <>
        <h2 className="text-lg font-semibold">Confirma tu firma</h2>
        <p className="text-sm text-muted-foreground">Estás por firmar <strong className="text-foreground">{fileName}</strong> con tu FIEL.</p>
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <MapPinned aria-hidden="true" />
          <AlertDescription className="text-amber-900 dark:text-amber-200">Al confirmar, pediremos tu ubicación como evidencia para completar la firma.</AlertDescription>
        </Alert>
        {locationError && <p role="alert" className="text-sm text-destructive">No se puede firmar sin tu ubicación: {locationError}. Habilita el permiso y vuelve a intentarlo.</p>}
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" disabled={busy} onClick={() => { if (cerFile && keyFile) onSubmit({ cerFile, keyFile, password }); }}><Signature aria-hidden="true" />{busy ? 'Procesando...' : 'Firmar'}</Button>
          <Button type="button" variant="outline" className="h-11 w-full" disabled={busy} onClick={() => setStep(2)}>Volver a mi FIEL</Button>
        </div>
        </>}
      </>}
    </section>
  );
}
