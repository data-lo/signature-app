'use client';

import { useTranslations } from 'next-intl';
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
  const t = useTranslations('documentDetail');
  const [cerFile, setCerFile] = useState<File | null>(null);
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function clearErrorIfComplete(cer: File | null, key: File | null, value: string) {
    if (cer && key && value.trim()) setError('');
  }

  function prepare() {
    if (!cerFile || !keyFile || !password.trim()) {
      setError(t('fiel.attachAll'));
      return;
    }
    setError('');
    setStep(3);
  }

  return (
    <section aria-label={t('guided.label')} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <StepProgress step={step} total={3} label={t('guided.progress')} />
      {step === 1 && <>
        <h2 className="text-lg font-semibold">{t('guided.reviewTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('guided.reviewFiel')}</p>
        <p className="border-t pt-4 text-sm text-muted-foreground">{t('guided.fielValid')}</p>
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" onClick={() => setStep(2)}>{t('continue')}</Button>
          {canReject && <Button type="button" variant="outline" className="h-11 w-full border-destructive/50 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onReject}>{t('rejectDocument')}</Button>}
        </div>
      </>}
      {step >= 2 && <div hidden={step !== 2} className={step === 2 ? 'flex flex-col gap-4' : ''}>
        <h2 className="text-lg font-semibold">{t('guided.prepareFiel')}</h2>
        <p className="text-sm text-muted-foreground">{t('guided.prepareFielDescription')}</p>
        <div><p className="mb-1 text-sm font-medium">{t('fiel.certificate')}</p><EfirmaFilePicker extension="cer" fileLabel={t('fiel.certificateLower')} onFileSelected={(file) => { setCerFile(file); clearErrorIfComplete(file, keyFile, password); }} /></div>
        <div><p className="mb-1 text-sm font-medium">{t('fiel.privateKey')}</p><EfirmaFilePicker extension="key" fileLabel={t('fiel.privateKeyLower')} onFileSelected={(file) => { setKeyFile(file); clearErrorIfComplete(cerFile, file, password); }} /></div>
        <TextField id="guided-fiel-password" label={t('guided.privateKeyPassword')} type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); clearErrorIfComplete(cerFile, keyFile, e.target.value); }} className="h-11 rounded-lg border-[#d1d1d1] bg-white px-4 pr-12 text-base text-[#202733] placeholder:text-[#777] md:text-base dark:bg-white" />
        <ErrorAlert message={error} className="has-[>svg]:gap-x-2" />
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" onClick={prepare}>{t('continue')}</Button>
          <Button type="button" variant="outline" className="h-11 w-full" onClick={() => { setCerFile(null); setKeyFile(null); setPassword(''); setError(''); setStep(1); }}>{t('guided.backToReview')}</Button>
        </div>
      </div>}
      {step === 3 && <>
        {requiresVerification && !verificationConfirmed ? <>
          <h2 className="text-lg font-semibold">{t('guided.verifyCode')}</h2>
          {verification && <SignatureVerificationCard {...verification} inline verificationOnly />}
          <Button type="button" variant="outline" className="h-11 w-full" disabled={verification?.isVerifyingCode || verification?.isRequestingCode} onClick={() => setStep(2)}>{t('guided.backToFiel')}</Button>
        </> : <>
        <h2 className="text-lg font-semibold">{t('guided.confirmTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t.rich('guided.aboutToSignFiel', { fileName, strong: (chunks) => <strong className="text-foreground">{chunks}</strong> })}</p>
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <MapPinned aria-hidden="true" />
          <AlertDescription className="text-amber-900 dark:text-amber-200">{t('guided.locationNotice')}</AlertDescription>
        </Alert>
        {locationError && <p role="alert" className="text-sm text-destructive">{t('guided.locationBlocked', { reason: locationError })}</p>}
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" disabled={busy} onClick={() => { if (cerFile && keyFile) onSubmit({ cerFile, keyFile, password }); }}><Signature aria-hidden="true" />{busy ? t('processing') : t('sign.sign')}</Button>
          <Button type="button" variant="outline" className="h-11 w-full" disabled={busy} onClick={() => setStep(2)}>{t('guided.backToFiel')}</Button>
        </div>
        </>}
      </>}
    </section>
  );
}
