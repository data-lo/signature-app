'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { ErrorAlert } from '@/components/ui/error-alert';
import { TextField } from '@/components/form/text-field';
import { getPendingSignatureContext } from '@/lib/pending-signature-context';
import { getPublicSigningContext } from '@/lib/public-signing-context';
import { getErrorMessage } from '@/lib/error-handler';
import { loginSchema, type LoginFormValues } from '../_schemas';
import { useLogin } from '../_hooks/useLogin';
import { Form } from '@/components/form/form';

export default function LoginForm() {
  const [hasPendingSignature, setHasPendingSignature] = useState(false);

  // localStorage solo existe en el cliente (ver historia "Notificación por Email para Firma
  // Simple y Vinculación de Cuenta", Caso C) — se lee tras el montaje para no generar un
  // mismatch de hidratación entre servidor y cliente.
  useEffect(() => {
    setHasPendingSignature(
      Boolean(getPendingSignatureContext() || getPublicSigningContext()),
    );
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const loginMutation = useLogin();

  return (
    <div>
      <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">Iniciar sesión</h2>
      <p className="mt-6 text-lg text-[#68717c] sm:text-xl">
        Ingresa con los datos de tu cuenta.
      </p>
      <div className="mt-9">
        {hasPendingSignature && (
          <div className="mb-4 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg px-4 py-2 text-sm dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900">
            Inicia sesión con el correo de la invitación para firmar el
            documento desde tu panel.
          </div>
        )}
        <Form onSubmit={handleSubmit((values) => loginMutation.mutate(values))}>
          <FieldGroup className="gap-7 [&_[data-slot=field-label]]:text-base [&_[data-slot=field-label]]:font-medium [&_[data-slot=field-error]]:mt-1 [&_[data-slot=field-error]]:font-medium [&_[data-slot=field-label]]:text-[#202733] [&_button[aria-label='Mostrar_contraseña']]:text-[#68717c] [&_button[aria-label='Ocultar_contraseña']]:text-[#68717c]">
            <TextField
              id="email"
              label="Correo electrónico"
              type="email"
              className="h-11 rounded-lg border-[#d1d1d1] bg-white px-4 text-base text-[#202733] placeholder:text-[#777] md:text-base dark:bg-white"
              placeholder="nombre@correo.com"
              autoComplete="email"
              error={errors.email}
              {...register('email')}
            />

            <TextField
              id="password"
              label="Contraseña"
              type="password"
              className="h-11 rounded-lg border-[#d1d1d1] bg-white px-4 pr-12 text-base text-[#202733] placeholder:text-[#777] md:text-base dark:bg-white"
              autoComplete="current-password"
              error={errors.password}
              {...register('password')}
            />

            <p className="-mt-3 text-right text-base">
              <Link
                href="/forgot-password"
                className="text-[#3a5895] underline-offset-2 hover:text-[#2a407a] hover:underline focus-visible:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </p>

            {loginMutation.isError && (
              <ErrorAlert
                message={getErrorMessage(
                  loginMutation.error,
                  'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
                )}
              />
            )}

            <Button
              type="submit"
              disabled={loginMutation.isPending}
              className="mt-5 h-11 w-full rounded-lg bg-[#3a5895] text-base font-semibold text-white hover:bg-[#2a407a]"
            >
              {loginMutation.isPending
                ? 'Iniciando sesión...'
                : 'Iniciar sesión'}
            </Button>

            <p className="text-center text-base text-[#68717c] sm:text-lg">
              ¿Aún no tienes cuenta?{' '}
              <Link href="/signup" className="text-[#3a5895] underline-offset-2 hover:text-[#2a407a] hover:underline focus-visible:underline">
                Crear cuenta
              </Link>
            </p>
          </FieldGroup>
        </Form>
      </div>
    </div>
  );
}
