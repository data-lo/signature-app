'use client';

import { useTranslations } from 'next-intl';
import { useWatch, type Control } from 'react-hook-form';
import { useDocumentApprovers } from '../_hooks/useDocumentApprovers';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';
import { signerColors } from './signer-colors';

export default function DocumentReviewSummary({ control, file, pageCount }: {
  control: Control<CreateDocumentSignaturesFormValues>;
  file: File | null;
  pageCount: number | null;
}) {
  const t = useTranslations('documentCreate');
  const values = useWatch({ control });
  const approvers = useDocumentApprovers(!!values.requiresApproval);
  const reviewer = approvers.data?.find((option) => option.value === values.reviewerUserId);
  const participants = values.collaborators ?? [];
  const signers = participants.filter((person) => person?.collaboratorType === 'SIGNER');
  const witnesses = participants.filter((person) => person?.collaboratorType === 'WITNESS');
  const signatures = signers.reduce((total, signer) => total + (signer?.collaboratorType === 'SIGNER' ? signer.signatures?.length ?? 0 : 0), 0);
  const options = [
    (values.signatureType === 'SIMPLE' || values.requiresTwoFactorAuth) && t('reviewSummary.securityCode'),
    values.requiresApproval && (reviewer ? t('reviewSummary.approvalWithName', { name: reviewer.label }) : t('reviewSummary.approval')),
    values.remindersEnabled && t('reviewSummary.reminders'),
    values.signatureType === 'BIOMETRIC' && t('reviewSummary.biometricCredits', { count: signers.length }),
  ].filter(Boolean);

  return (
    <div className="mt-8 space-y-8">
      <section aria-labelledby="review-document-heading">
        <h3 id="review-document-heading" className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('reviewSummary.document')}</h3>
        <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
          <div className="flex items-center gap-4 px-4 py-4 sm:px-5">
            <div className="min-w-0">
            <p className="break-words font-semibold">{file?.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{[pageCount !== null && t('progress.pages', { count: pageCount }), t('reviewSummary.placed', { count: signatures })].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 px-4 py-4 sm:px-5">
            <div className="min-w-0">
            {values.signatureType && <p className="font-medium">{t(`signatureTypes.${values.signatureType}.label`)}</p>}
            {options.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{options.join(' · ')}</p>}
            </div>
          </div>
        </div>
      </section>
      <section aria-labelledby="review-signers-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 id="review-signers-heading" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('participants.signersHeading', { count: signers.length })}</h3>
          {values.requiresOrder && <span className="text-sm text-muted-foreground">{t('reviewSummary.inOrder')}</span>}
        </div>
        <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
          {signers.map((signer, index) => {
            if (!signer || signer.collaboratorType !== 'SIGNER') return null;
            const pages = [...new Set((signer.signatures ?? []).map((signature) => signature.page).filter((page): page is number => page !== undefined))].sort((a, b) => a - b);
            return (
              <div key={`${signer.email}-${index}`} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
                {values.requiresOrder && <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-primary/5 text-xs font-medium text-primary">{index + 1}</span>}
                <span aria-hidden style={signerColors(index).surface} className="flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-medium">{[signer.firstName, signer.lastName].map((name) => Array.from(name?.trim() ?? '')[0] ?? '').join('').toLocaleUpperCase('es-MX')}</span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words font-semibold">{`${signer.firstName ?? ''} ${signer.lastName ?? ''}`.trim()} {signer.isSelf && <span className="ml-1 rounded-full border border-primary/15 bg-primary/5 px-2 py-0.5 text-xs font-medium text-primary">{t('participants.you')}</span>}</p>
                  <p className="mt-1 break-all text-sm text-muted-foreground">{signer.email}{values.signatureType === 'ADVANCED' && signer.signerTaxId && <> · {t('reviewSummary.taxId', { taxId: signer.signerTaxId })}</>}</p>
                </div>
                <p className="rounded-lg border border-border bg-muted/30 px-2.5 py-1 text-sm text-muted-foreground">{t('placement.signatureCount', { count: signer.signatures?.length ?? 0 })}{pages.length > 0 && ` · ${t('reviewSummary.pages', { count: pages.length, pages: pages.join(', ') })}`}</p>
              </div>
            );
          })}
        </div>
      </section>
      {witnesses.length > 0 && <section aria-labelledby="review-witnesses-heading">
        <h3 id="review-witnesses-heading" className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('participants.witnessesHeading', { count: witnesses.length })}</h3>
        <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
          {witnesses.map((witness, index) => witness && <div key={`${witness.email}-${index}`} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">{[witness.firstName, witness.lastName].map((name) => Array.from(name?.trim() ?? '')[0] ?? '').join('').toLocaleUpperCase('es-MX')}</span>
            <div className="min-w-0 flex-1 basis-40">
              <p className="break-words font-semibold">{`${witness.firstName ?? ''} ${witness.lastName ?? ''}`.trim()}</p>
              <p className="mt-1 break-all text-sm text-muted-foreground">{witness.email}</p>
            </div>
          </div>)}
        </div>
      </section>}
    </div>
  );
}
