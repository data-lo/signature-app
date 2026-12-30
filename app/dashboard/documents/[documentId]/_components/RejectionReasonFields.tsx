'use client';

import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { translateIfKey } from '@/lib/i18n/translate-if-key';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

export default function RejectionReasonFields({ value, onChange, disabled, errorMessage, placeholder, registration }: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  errorMessage?: string;
  placeholder: string;
  registration?: UseFormRegisterReturn;
}) {
  const t = useTranslations();
  const id = useId();
  return <div className="space-y-3">
    <label htmlFor={id} className="block text-sm font-medium">{t('documentDetail.approval.reason')}</label>
    <div className="flex flex-wrap gap-2">
      {(['dataError', 'missingInformation', 'incorrectAmount'] as const).map((reason) => <Button key={reason} type="button" variant="secondary" size="sm" disabled={disabled} onClick={() => onChange(`${t(`documentDetail.approval.reasons.${reason}`)}: `)}>{t(`documentDetail.approval.reasons.${reason}`)}</Button>)}
    </div>
    <Textarea {...registration} id={id} className="min-h-28 rounded-md bg-card px-4 text-base md:text-base" placeholder={placeholder} value={value} maxLength={300} aria-required="true" aria-invalid={Boolean(errorMessage)} aria-describedby={errorMessage ? `${id}-error` : undefined} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    {errorMessage && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{translateIfKey(t, errorMessage).replace(/\.(\s*)$/, '$1')}</p>}
    <p className="text-right text-xs text-muted-foreground" aria-live="polite">{value.length} / 300</p>
  </div>;
}
