'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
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
          'No se pudo actualizar la contraseña. Intenta de nuevo.',
        ),
      );
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">Nueva contraseña</h2>
      </div>
      <div className="mt-8">
        <Form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-7 [&_[data-slot=field-label]]:text-base [&_[data-slot=field-label]]:font-medium [&_[data-slot=field-error]]:mt-1 [&_[data-slot=field-error]]:font-medium [&_[data-slot=field-label]]:text-[#202733] [&_button[aria-label='Mostrar_contraseña']]:text-[#68717c] [&_button[aria-label='Ocultar_contraseña']]:text-[#68717c] [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-lg [&_[data-slot=input]]:border-[#d1d1d1] [&_[data-slot=input]]:bg-white [&_[data-slot=input]]:px-4 [&_[data-slot=input]]:pr-12 [&_[data-slot=input]]:text-base [&_[data-slot=input]]:text-[#202733] [&_[data-slot=input]]:placeholder:text-[#777]">
            <PasswordInput
              id="newPassword"
              label="Nueva contraseña"
              description="Mínimo 8 caracteres."
              autoComplete="new-password"
              error={errors.newPassword}
              {...register('newPassword')}
            />

            <PasswordInput
              id="confirmPassword"
              label="Confirmar contraseña"
              autoComplete="new-password"
              error={errors.confirmPassword}
              {...register('confirmPassword')}
            />

            {resetError && <ErrorAlert message={resetError} />}

            <Button type="submit" disabled={isSubmitting} className="h-11 w-full rounded-lg bg-[#3a5895] text-base font-semibold text-white hover:bg-[#2a407a]">
              {isSubmitting ? 'Actualizando...' : 'Actualizar contraseña'}
            </Button>
          </FieldGroup>
        </Form>
      </div>
    </>
  );
}
