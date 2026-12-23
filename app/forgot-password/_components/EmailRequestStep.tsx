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
          <FieldGroup>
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

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? t('emailStep.submitting') : t('emailStep.submit')}
            </Button>
          </FieldGroup>
        </Form>
      </div>
    </>
  );
}
