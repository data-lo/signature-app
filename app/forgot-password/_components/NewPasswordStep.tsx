'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { FieldGroup } from '@/components/ui/field';
import { PasswordInput } from '@/components/form/password-input';
import { getErrorMessage } from '@/lib/error-handler';
import { resetPasswordRequest } from '../_requests';
import { resetStepSchema, type ResetStepFormValues } from '../_schemas';
import { Form } from '@/components/form/form';

interface NewPasswordStepProps {
  resetToken: string;
  onSuccess: () => void;
}

export default function NewPasswordStep({
  resetToken,
  onSuccess,
}: NewPasswordStepProps) {
  const t = useTranslations('auth.forgotPassword.resetStep');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetStepFormValues>({ resolver: zodResolver(resetStepSchema) });

  async function onSubmit(values: ResetStepFormValues) {
    setResetError(null);
    setIsSubmitting(true);
    try {
      await resetPasswordRequest(
        resetToken,
        values.newPassword,
        values.confirmPassword,
      );
      onSuccess();
    } catch (error) {
      setResetError(
        getErrorMessage(
          error,
          t('error'),
        ),
      );
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">{t('title')}</h2>
      </div>
      <div className="mt-8">
        <Form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup>
            <PasswordInput
              id="newPassword"
              label={t('newPasswordLabel')}
              description={t('newPasswordHint')}
              autoComplete="new-password"
              error={errors.newPassword}
              {...register('newPassword')}
            />

            <PasswordInput
              id="confirmPassword"
              label={t('confirmPasswordLabel')}
              autoComplete="new-password"
              error={errors.confirmPassword}
              {...register('confirmPassword')}
            />

            {resetError && <ErrorAlert message={resetError} />}

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? t('submitting') : t('submit')}
            </Button>
          </FieldGroup>
        </Form>
      </div>
    </>
  );
}
