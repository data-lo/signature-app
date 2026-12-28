'use client';

import { useTranslations } from 'next-intl';
import type { FormEventHandler } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/form/form';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { X } from 'lucide-react';
import RejectionReasonFields from './RejectionReasonFields';

interface RejectDocumentFormProps {
  /** `register('reason')` del formulario que gobierna la sección. */
  reasonField: UseFormRegisterReturn;
  fileName: string;
  reasonValue: string;
  onReasonChange: (value: string) => void;
  errorMessage?: string;
  isRejecting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}

/** Motivo del rechazo. La validación y el envío los gobierna la sección; aquí solo se dibuja. */
export default function RejectDocumentForm({
  reasonField,
  fileName,
  reasonValue,
  onReasonChange,
  errorMessage,
  isRejecting,
  onSubmit,
  onCancel,
}: RejectDocumentFormProps) {
  const t = useTranslations('documentDetail');
  return (
    <Form onSubmit={onSubmit} className="flex flex-col">
      <DialogHeader className="relative border-b px-6 py-5 pr-14">
        <DialogTitle className="text-xl font-semibold leading-snug">{t('approval.rejectTitle')}</DialogTitle>
        <p className="break-words text-sm text-muted-foreground">{fileName}</p>
        <Button type="button" iconOnly variant="ghost" size="sm" className="absolute right-4 top-4" aria-label={t('close')} disabled={isRejecting} onClick={onCancel}><X /></Button>
      </DialogHeader>
      <div className="space-y-5 px-6 py-6">
        <DialogDescription>{t('reject.dialogDescription')}</DialogDescription>
        <RejectionReasonFields registration={reasonField} value={reasonValue} onChange={onReasonChange} disabled={isRejecting} errorMessage={errorMessage} placeholder={t('reject.placeholder')} />
      </div>
      <DialogFooter className="mx-0 mb-0 rounded-b-xl bg-muted/30 px-6 py-4">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isRejecting}>{t('cancel')}</Button>
        <Button isLoading={isRejecting} loadingText={t('rejecting')} type="submit" variant="danger">{t('approval.confirmReject')}</Button>
      </DialogFooter>
    </Form>
  );
}
