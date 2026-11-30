'use client';

import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Field, FieldLabel, FieldError, FieldGroup } from '@/components/ui/field';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { getErrorMessage } from '@/lib/error-handler';
import { forgotPasswordRequest, verifyResetCodeRequest } from '../_requests';
import { otpStepSchema, type OtpStepFormValues } from '../_schemas';
import { Form } from '@/components/form/form';

const RESEND_COOLDOWN_SECONDS = 30;

interface OtpVerificationStepProps {
  email: string;
  onSuccess: (resetToken: string) => void;
}

export default function OtpVerificationStep({
  email,
  onSuccess,
}: OtpVerificationStepProps) {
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
    formState: { errors },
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
        getErrorMessage(error, 'Código de verificación inválido o expirado'),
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
        <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">Verifica tu código</h2>
      </div>
      <div className="mt-8">
        <p className="mb-9 text-lg leading-relaxed text-[#68717c]">
          Enviamos un código de verificación a <strong>{email}</strong>.
          Ingrésalo para continuar.
        </p>

        <Form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-7 [&_[data-slot=field-label]]:text-base [&_[data-slot=field-label]]:font-medium [&_[data-slot=field-error]]:mt-1 [&_[data-slot=field-error]]:font-medium [&_[data-slot=field-label]]:text-[#202733] [&_button[aria-label='Mostrar_contraseña']]:text-[#68717c] [&_button[aria-label='Ocultar_contraseña']]:text-[#68717c] [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-lg [&_[data-slot=input]]:border-[#d1d1d1] [&_[data-slot=input]]:bg-white [&_[data-slot=input]]:px-4 [&_[data-slot=input]]:pr-12 [&_[data-slot=input]]:text-base [&_[data-slot=input]]:text-[#202733] [&_[data-slot=input]]:placeholder:text-[#777]">
            <Field data-invalid={errors.code ? true : undefined}>
              <FieldLabel htmlFor="code">Código de verificación</FieldLabel>
              <Controller
                control={control}
                name="code"
                render={({ field }) => (
                  <InputOTP
                    id="code"
                    maxLength={6}
                    value={field.value}
                    onChange={field.onChange}
                    aria-label="Código de verificación"
                  >
                    <InputOTPGroup className="[&_[data-slot=input-otp-slot]]:size-11 [&_[data-slot=input-otp-slot]]:border-[#d1d1d1] [&_[data-slot=input-otp-slot]]:bg-white [&_[data-slot=input-otp-slot]]:text-lg">
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                      <InputOTPSlot index={3} />
                      <InputOTPSlot index={4} />
                      <InputOTPSlot index={5} />
                    </InputOTPGroup>
                  </InputOTP>
                )}
              />
              <FieldError errors={errors.code ? [errors.code] : undefined} />
            </Field>

            {verifyError && <ErrorAlert message={verifyError} />}

            <Button type="submit" disabled={isSubmitting} className="h-11 w-full rounded-lg bg-[#3a5895] text-base font-semibold text-white hover:bg-[#2a407a]">
              {isSubmitting ? 'Verificando...' : 'Verificar código'}
            </Button>

            <Button
              type="button"
              variant="ghost"
              disabled={resendState === 'sending' || cooldown > 0}
              onClick={handleResend}
              className="w-full text-[#3a5895] underline underline-offset-2 hover:text-[#2a407a]"
            >
              {cooldown > 0
                ? `Reenviar código (${cooldown}s)`
                : resendState === 'sending'
                  ? 'Reenviando...'
                  : 'Reenviar código'}
            </Button>

            {resendState === 'error' && (
              <ErrorAlert message="No se pudo reenviar el código. Intenta de nuevo." />
            )}
          </FieldGroup>
        </Form>
      </div>
    </>
  );
}
