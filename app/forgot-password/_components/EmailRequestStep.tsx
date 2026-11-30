'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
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

const GENERIC_SUCCESS_MESSAGE =
  'Si el correo está registrado, recibirás un código de verificación';

export default function EmailRequestStep({ onSuccess }: EmailRequestStepProps) {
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
      toast.success(GENERIC_SUCCESS_MESSAGE);
      onSuccess(values.email);
    } catch (error) {
      setRequestError(
        getErrorMessage(error, 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">Recupera tu contraseña</h2>
      </div>
      <div className="mt-8">
        <p className="mb-9 text-lg leading-relaxed text-[#68717c]">
          Ingresa tu correo electrónico y te enviaremos un código para
          restablecer tu contraseña.
        </p>

        <Form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-7 [&_[data-slot=field-label]]:text-base [&_[data-slot=field-label]]:font-medium [&_[data-slot=field-error]]:mt-1 [&_[data-slot=field-error]]:font-medium [&_[data-slot=field-label]]:text-[#202733] [&_button[aria-label='Mostrar_contraseña']]:text-[#68717c] [&_button[aria-label='Ocultar_contraseña']]:text-[#68717c] [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-lg [&_[data-slot=input]]:border-[#d1d1d1] [&_[data-slot=input]]:bg-white [&_[data-slot=input]]:px-4 [&_[data-slot=input]]:pr-12 [&_[data-slot=input]]:text-base [&_[data-slot=input]]:text-[#202733] [&_[data-slot=input]]:placeholder:text-[#777]">
            <TextField
              id="email"
              label="Correo electrónico"
              type="email"
              autoComplete="email"
              placeholder="nombre@correo.com"
              error={errors.email}
              {...register('email')}
            />

            {requestError && <ErrorAlert message={requestError} />}

            <Button type="submit" disabled={isSubmitting} className="h-11 w-full rounded-lg bg-[#3a5895] text-base font-semibold text-white hover:bg-[#2a407a]">
              {isSubmitting ? 'Enviando...' : 'Enviar código'}
            </Button>
          </FieldGroup>
        </Form>
      </div>
    </>
  );
}
