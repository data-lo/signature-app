'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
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
  const t = useTranslations('documentDetail');
  const tr = useTranslate();
  const busy = signing.isSigning || signing.isRequestingLocation;
  return (
    <section aria-label={t('guided.label')} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <StepProgress step={step} total={2} label={t('guided.progress')} />
      {step === 1 ? <>
        <h2 className="text-lg font-semibold">{t('guided.reviewTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('guided.reviewConfirm')}</p>
        {needsSetup && <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <AlertDescription className="text-amber-900 dark:text-amber-200">{t('guided.setUpSimple')}</AlertDescription>
        </Alert>}
        {needsSetup && <Link href="/dashboard/personal-documents/identity" className={buttonVariants({ variant: 'outline', className: 'h-11 w-full' })}>{t('sign.setUpMySignature')}</Link>}
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-11 w-full text-base font-semibold" disabled={needsSetup} onClick={() => onStepChange(2)}>{t('continue')}</Button>
          {canReject && <Button type="button" variant="outline" className="h-11 w-full border-destructive/50 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onReject}>{t('rejectDocument')}</Button>}
        </div>
      </> : <>
        <h2 className="text-lg font-semibold">{t('guided.confirmTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t.rich('guided.aboutToSignSimple', { fileName, strong: (chunks) => <strong className="text-foreground">{chunks}</strong> })}</p>
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <MapPinned aria-hidden="true" />
            <AlertDescription className="text-amber-900 dark:text-amber-200">{t('guided.locationNotice')}</AlertDescription>
        </Alert>
        {signing.geoBlockedReason && <ErrorAlert message={signing.geoBlockedReason === tr(GEOLOCATION_ERROR_MESSAGES['permission-denied']) ? tr(GEOLOCATION_PERMISSION_INSTRUCTION) : tr('common.geolocation.cannotSign', { reason: signing.geoBlockedReason })} />}
        {requiresVerification ? <SignatureVerificationCard {...verification} inline /> : <>
          <Button type="button" className="h-11 w-full text-base font-semibold" disabled={busy || needsSetup} onClick={signing.onSign}>
            <Signature aria-hidden="true" />{signing.isRequestingLocation ? t('sign.gettingLocation') : signing.isSigning ? t('sign.signing') : t('sign.sign')}
          </Button>
        </>}
        <Button type="button" variant="outline" className="h-11 w-full" disabled={busy} onClick={() => onStepChange(1)}>{t('guided.backToReview')}</Button>
      </>}
    </section>
  );
}
