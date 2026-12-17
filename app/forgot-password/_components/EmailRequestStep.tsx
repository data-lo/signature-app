'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { ErrorAlert } from '@/components/ui/error-alert';
import { TextField } from '@/components/form/text-field';
import { getErrorMessage } from '@/lib/error-handler';
import { forgotPasswordRequest } from '../_requests';
import { emailStepSchema, type EmailStepFormValues } from '../_schemas';
import { Form } from '@/components/form/form';

interface EmailRequestStepProps {
  onSuccess: (email: string) => void;
}

export default function EmailRequestStep({ onSuccess }: EmailRequestStepProps) {
  const t = useTranslations('auth.forgotPassword');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmailStepFormValues>({ resolver: zodResolver(emailStepSchema) });

  async function onSubmit(values: EmailStepFormValues) {
    setRequestError(null);
    setIsSubmitting(true);
    try {
      await forgotPasswordRequest(values.email);
      toast.success(t('emailStep.genericSuccess'));
      onSuccess(values.email);
    } catch (error) {
      setRequestError(
        getErrorMessage(error, t('connectionError')),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">{t('emailStep.title')}</h2>
      </div>
      <div className="mt-8">
        <p className="mb-9 text-lg leading-relaxed text-[#68717c]">
          {t('emailStep.description')}
        </p>

        <Form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-7 [&_[data-slot=field-label]]:text-base [&_[data-slot=field-label]]:font-medium [&_[data-slot=field-error]]:mt-1 [&_[data-slot=field-error]]:font-medium [&_[data-slot=field-label]]:text-[#202733] [&_[data-password-toggle]]:text-[#68717c] [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-lg [&_[data-slot=input]]:border-[#d1d1d1] [&_[data-slot=input]]:bg-white [&_[data-slot=input]]:px-4 [&_[data-slot=input]]:pr-12 [&_[data-slot=input]]:text-base [&_[data-slot=input]]:text-[#202733] [&_[data-slot=input]]:placeholder:text-[#777]">
            <TextField
              id="email"
              label={t('emailStep.emailLabel')}
              type="email"
              autoComplete="email"
              placeholder={t('emailStep.emailPlaceholder')}
              error={errors.email}
              {...register('email')}
            />

            {requestError && <ErrorAlert message={requestError} />}

            <Button type="submit" disabled={isSubmitting} className="h-11 w-full rounded-lg bg-[#3a5895] text-base font-semibold text-white hover:bg-[#2a407a]">
              {isSubmitting ? t('emailStep.submitting') : t('emailStep.submit')}
            </Button>
          </FieldGroup>
        </Form>
      </div>
    </>
  );
}
