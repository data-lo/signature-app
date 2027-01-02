'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { ActionFooter } from '@/components/ui/action-footer';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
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
  const t = useTranslations('documentDetail');
  const tr = useTranslate();
  const busy = Boolean(biometric?.isStarting || biometric?.isRequestingLocation);
  const backAction = (
    <Button variant="ghost" disabled={busy || (requiresVerification && (verification.isRequestingCode || verification.isVerifyingCode))} onClick={() => onStepChange(1)}>
      <ArrowLeft aria-hidden />{t('guided.backToReview')}
    </Button>
  );
  return (
    <section aria-label={t('guided.label')} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <StepProgress step={step} total={2} label={t('guided.progress')} />
      {step === 1 ? <>
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{t('guided.reviewTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('guided.reviewConfirm')}</p>
        </div>
        <ActionFooter className="flex-wrap">
          {canReject && <Button type="button" variant="danger-ghost" onClick={onReject}>{t('rejectAction')}</Button>}
          <Button type="button" onClick={() => onStepChange(2)}>{t('continue')}</Button>
        </ActionFooter>
      </> : <>
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{t('guided.confirmTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t.rich('guided.aboutToSignBiometric', { fileName, strong: (chunks) => <strong className="text-foreground">{chunks}</strong> })}</p>
        </div>
        {requiresVerification ? <SignatureVerificationCard {...verification} inline verificationOnly backAction={backAction} /> : <>
          {identityRequired && <ErrorAlert title={tr(BIOMETRIC_IDENTITY_REQUIRED_TITLE)} message={<><p>{tr(BIOMETRIC_IDENTITY_REQUIRED_MESSAGE)}</p><Link href="/dashboard/personal-documents/identity" className="font-medium underline underline-offset-3">{t('biometricIdentity.verify')}</Link></>} />}
          {biometric ? <BiometricSignaturePanel {...biometric} backAction={backAction} signatureButton /> : backAction}
        </>}
      </>}
    </section>
  );
}
