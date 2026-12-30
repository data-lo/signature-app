'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { ActionFooter } from '@/components/ui/action-footer';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ArrowLeft, MapPinned, Signature } from 'lucide-react';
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
  documentId: string;
  needsSetup: boolean;
  requiresVerification: boolean;
  verification: SignatureVerificationProps;
  signing: DocumentSigningProps;
  canReject: boolean;
  onReject: () => void;
}

export default function GuidedSimpleSigning({ step, onStepChange, fileName, documentId, needsSetup, requiresVerification, verification, signing, canReject, onReject }: Props) {
  const t = useTranslations('documentDetail');
  const tr = useTranslate();
  const busy = signing.isSigning || signing.isRequestingLocation;
  if (needsSetup) {
    const returnTo = `/dashboard/documents/${encodeURIComponent(documentId)}`;
    return <section className="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">{t('setupRequired.eyebrow')}</p>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('setupRequired.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('setupRequired.description')}</p>
      </div>
      <ActionFooter className="mt-2 flex-wrap">
        {canReject && <Button type="button" variant="danger-ghost" onClick={onReject}>{t('rejectAction')}</Button>}
        <Link href={`/dashboard/personal-documents/identity?returnTo=${encodeURIComponent(returnTo)}`} className={buttonVariants({ variant: 'primary' })}>{t('setupRequired.configure')}</Link>
      </ActionFooter>
    </section>;
  }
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
          <p className="text-sm text-muted-foreground">{t('guided.reviewConfirmSimple')}</p>
        </div>
        <ActionFooter className="flex-wrap">
          {canReject && <Button type="button" variant="danger-ghost" onClick={onReject}>{t('rejectAction')}</Button>}
          <Button type="button" disabled={needsSetup} onClick={() => onStepChange(2)}>{t('continue')}</Button>
        </ActionFooter>
      </> : <>
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{t('guided.confirmTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t.rich('guided.aboutToSignSimple', { fileName, strong: (chunks) => <strong className="text-foreground">{chunks}</strong> })}</p>
        </div>
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <MapPinned aria-hidden="true" />
            <AlertDescription className="text-amber-900 dark:text-amber-200">{t('guided.locationNotice')}</AlertDescription>
        </Alert>
        {signing.geoBlockedReason && <ErrorAlert message={signing.geoBlockedReason === tr(GEOLOCATION_ERROR_MESSAGES['permission-denied']) ? tr(GEOLOCATION_PERMISSION_INSTRUCTION) : tr('common.geolocation.cannotSign', { reason: signing.geoBlockedReason })} />}
        {requiresVerification ? <SignatureVerificationCard {...verification} inline backAction={backAction} /> : <ActionFooter className="flex-wrap">
          {backAction}
          <Button fitLabel isLoading={busy} loadingText={signing.isRequestingLocation ? t('sign.gettingLocation') : t('sign.signing')} type="button" disabled={needsSetup} onClick={signing.onSign}>
            <Signature aria-hidden />{t('sign.sign')}
          </Button>
        </ActionFooter>}
      </>}
    </section>
  );
}
