'use client';

import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { FieldGroup } from '@/components/ui/field';
import { FormInput } from '@/components/form/form-input';
import { getErrorMessage } from '@/lib/error-handler';
import { forgotPasswordRequest, verifyResetCodeRequest } from '../_requests';
import { otpStepSchema, type OtpStepFormValues } from '../_schemas';
import { Form } from '@/components/form/form';

const RESEND_COOLDOWN_SECONDS = 30;

interface SecurityCodeStepProps {
  email: string;
  onSuccess: (resetToken: string) => void;
}

export default function SecurityCodeStep({
  email,
  onSuccess,
}: SecurityCodeStepProps) {
  const t = useTranslations('auth.forgotPassword.codeStep');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'error'>(
    'idle',
  );
  const [cooldown, setCooldown] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const {
    control,
    handleSubmit,
  } = useForm<OtpStepFormValues>({
    resolver: zodResolver(otpStepSchema),
    defaultValues: { code: '' },
  });

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  function startCooldown() {
    setCooldown(RESEND_COOLDOWN_SECONDS);
    intervalRef.current = setInterval(() => {
      setCooldown((current) => {
        if (current <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
  }

  async function onSubmit(values: OtpStepFormValues) {
    setVerifyError(null);
    setIsSubmitting(true);
    try {
      const { resetToken } = await verifyResetCodeRequest(email, values.code);
      onSuccess(resetToken);
    } catch (error) {
      setVerifyError(
        getErrorMessage(error, t('invalidCode')),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    setResendState('sending');
    try {
      await forgotPasswordRequest(email);
      setResendState('idle');
      startCooldown();
    } catch {
      setResendState('error');
    }
  }

  return (
    <>
      <div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">{t('title')}</h2>
      </div>
      <div className="mt-8">
        <p className="mb-9 text-lg leading-relaxed text-[#68717c]">
          {t.rich('description', {
            email,
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </p>

        <Form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup>
            <FormInput control={control} name="code" id="code" label={t('codeLabel')}
              type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              placeholder={t('codePlaceholder')} />

            {verifyError && <ErrorAlert message={verifyError} />}

            <Button size="lg" fullWidth disabled={resendState === 'sending'} isLoading={isSubmitting} loadingText={t('submitting')} type="submit">
              {t('submit')}
            </Button>

            <Button
              size="lg"
              fullWidth
              isLoading={resendState === 'sending'}
              loadingText={t('resending')}
              type="button"
              variant="secondary"
              disabled={isSubmitting || cooldown > 0}
              onClick={handleResend}
            >
              {cooldown > 0 ? t('resendCooldown', { seconds: cooldown }) : t('resend')}
            </Button>

            {resendState === 'error' && (
              <ErrorAlert message={t('resendError')} />
            )}
          </FieldGroup>
        </Form>
      </div>
    </>
  );
}
