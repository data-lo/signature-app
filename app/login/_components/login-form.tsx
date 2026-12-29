'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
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
import { invitationFromReturnTo, setPendingOrganizationInvitation } from '@/lib/pending-organization-invitation';
import InvitationAuthNotice from '@/app/join/_components/InvitationAuthNotice';

export default function LoginForm() {
  const t = useTranslations('auth.login');
  const [hasPendingSignature, setHasPendingSignature] = useState(false);

  // localStorage solo existe en el cliente (ver historia "Notificación por Email para Firma
  // Simple y Vinculación de Cuenta", Caso C) — se lee tras el montaje para no generar un
  // mismatch de hidratación entre servidor y cliente.
  useEffect(() => {
    const invitation = invitationFromReturnTo(window.location.search);
    if (invitation) setPendingOrganizationInvitation(invitation);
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
      <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">{t('title')}</h2>
      <p className="mt-6 text-lg text-[#68717c] sm:text-xl">
        {t('subtitle')}
      </p>
      <div className="mt-9">
        <InvitationAuthNotice className="border-border bg-muted/50" />
        {hasPendingSignature && (
          <div className="mb-4 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg px-4 py-2 text-sm dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900">
            {t('pendingSignature')}
          </div>
        )}
        <Form onSubmit={handleSubmit((values) => loginMutation.mutate(values))}>
          <FieldGroup>
            <TextField
              id="email"
              label={t('emailLabel')}
              type="email"
              className="h-11 rounded-lg border-[#d1d1d1] bg-white px-4 text-base text-[#202733] placeholder:text-[#777] md:text-base dark:bg-white"
              placeholder={t('emailPlaceholder')}
              autoComplete="email"
              error={errors.email}
              {...register('email')}
            />

            <TextField
              id="password"
              label={t('passwordLabel')}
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
                {t('forgotPassword')}
              </Link>
            </p>

            {loginMutation.isError && (
              <ErrorAlert
                message={getErrorMessage(
                  loginMutation.error,
                  t('connectionError'),
                )}
              />
            )}

            <Button
              size="lg"
              isLoading={loginMutation.isPending}
              loadingText={t('submitting')}
              type="submit"
              className="mt-5 w-full"
            >
              {t('submit')}
            </Button>

            <p className="text-center text-base text-[#68717c] sm:text-lg">
              {t('noAccount')}{' '}
              <Link href="/signup" className="text-[#3a5895] underline-offset-2 hover:text-[#2a407a] hover:underline focus-visible:underline">
                {t('createAccount')}
              </Link>
            </p>
          </FieldGroup>
        </Form>
      </div>
    </div>
  );
}
