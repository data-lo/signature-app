'use client';

import { ActionFooter } from '@/components/ui/action-footer';
import { useTranslations } from 'next-intl';
import type { FormEventHandler } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Form } from '@/components/form/form';
import { FormFieldShell } from '@/components/form/form-field';

interface RejectDocumentFormProps {
  /** `register('reason')` del formulario que gobierna la sección. */
  reasonField: UseFormRegisterReturn;
  errorMessage?: string;
  isRejecting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}

/** Motivo del rechazo. La validación y el envío los gobierna la sección; aquí solo se dibuja. */
export default function RejectDocumentForm({
  reasonField,
  errorMessage,
  isRejecting,
  onSubmit,
  onCancel,
}: RejectDocumentFormProps) {
  const t = useTranslations('documentDetail');
  return (
    <Form
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
    >
      <FormFieldShell id="rejection-reason" label={t('reject.reason')} errorMessage={errorMessage}>
        <Textarea
        id="rejection-reason"
        className="rounded-lg bg-card px-4 text-base md:text-base"
        placeholder={t('reject.placeholder')}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? 'rejection-reason-error' : undefined}
        disabled={isRejecting}
        {...reasonField}
        />
      </FormFieldShell>
      <ActionFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isRejecting}>
          {t('cancel')}
        </Button>
        <Button isLoading={isRejecting} loadingText={t('rejecting')} type="submit" variant="danger">
          {t('approval.confirmReject')}
        </Button>
      </ActionFooter>
    </Form>
  );
}
