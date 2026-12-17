'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { ErrorAlert } from '@/components/ui/error-alert';
import { TextField } from '@/components/form/text-field';
import { FormCheckbox } from '@/components/form/form-checkbox';
import {
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from '@/components/form/turnstile-widget';
import { getPendingSignatureContext } from '@/lib/pending-signature-context';
import { getPublicSigningContext } from '@/lib/public-signing-context';
import { getErrorMessage } from '@/lib/error-handler';
import { registerSchema, type RegisterFormValues } from '../_schemas';
import { useRegister } from '../_hooks/useRegister';
import { Form } from '@/components/form/form';
import { formatPersonName } from '@/lib/format-person-name';

interface SignupFormProps {
  /** Prellenado cuando se llega desde /join con un RFC nuevo (ver Escenario 4 de la historia). */
  defaultTaxId?: string;
  /** Presente cuando se llega desde /join — une automáticamente al registrarse. */
  invitationToken?: string;
  /** Clave pública de Cloudflare Turnstile, leída en el servidor (ver `app/signup/page.tsx`). */
  turnstileSiteKey?: string;
  /** URL de los términos y condiciones (`TERMS_URL`, leída en `app/signup/page.tsx`). */
  termsUrl?: string;
  /** URL del aviso de privacidad (`PRIVACY_URL`, leída en `app/signup/page.tsx`). */
  privacyUrl?: string;
}

/**
 * Enlace legal dentro de la etiqueta de la casilla de términos.
 *
 * Abre en otra pestaña para no perder lo que ya se tecleó en el formulario. Sin URL configurada
 * se muestra el texto sin enlace, en vez de un `href` vacío que recargaría el registro.
 *
 * @param props.href - URL configurada, o nada si falta la variable de entorno.
 * @param props.children - Texto del enlace.
 * @returns El enlace, o el texto solo.
 *
 * @example
 * ```tsx
 * <LegalLink href={termsUrl}>términos y condiciones</LegalLink>
 * ```
 */
function LegalLink({
  href,
  children,
}: {
  href?: string;
  children: React.ReactNode;
}) {
  if (!href) return <span>{children}</span>;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#3a5895] underline-offset-2 hover:text-[#2a407a] hover:underline focus-visible:underline"
    >
      {children}
    </a>
  );
}

export default function SignupForm({
  defaultTaxId,
  invitationToken,
  turnstileSiteKey,
  termsUrl,
  privacyUrl,
}: SignupFormProps) {
  const t = useTranslations('auth.signup');
  const [hasPendingSignature, setHasPendingSignature] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [turnstileUnavailable, setTurnstileUnavailable] = useState(!turnstileSiteKey);
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);

  const useFormInstance = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    // La casilla de términos empieza desmarcada: la aceptación tiene que ser un acto explícito.
    defaultValues: { taxId: defaultTaxId ?? '', acceptedTerms: false },
  });
  const {
    control,
    register: registerField,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useFormInstance;

  // Ver historia "Notificación por Email para Firma Simple y Vinculación de Cuenta" (Caso B):
  // localStorage solo existe en el cliente, así que el prellenado ocurre tras el montaje en vez
  // de en defaultValues (evita un mismatch de hidratación entre servidor y cliente).
  useEffect(() => {
    const context = getPendingSignatureContext();
    if (context?.email) {
      setValue('email', context.email);
      setHasPendingSignature(true);
    }
    // La invitación de la pantalla pública no guarda el correo: sólo se avisa, sin prellenar.
    if (getPublicSigningContext()) {
      setHasPendingSignature(true);
    }
  }, [setValue]);

  /**
   * Un token de Turnstile solo se puede canjear una vez: si el registro falla (por el CAPTCHA o
   * por cualquier otra cosa, como un CURP repetido), el token que ya viajó al backend queda
   * quemado y hay que pedir un reto nuevo antes de que el usuario reintente.
   */
  const resetTurnstile = useCallback(() => {
    setTurnstileToken(null);
    turnstileRef.current?.reset();
  }, []);

  const registerMutation = useRegister({ onError: resetTurnstile });

  const submitRegistration = (values: RegisterFormValues) => {
    if (!turnstileToken) {
      if (!turnstileUnavailable) setTurnstileError(t('captchaRequired'));
      return;
    }

    setTurnstileError(null);
    registerMutation.mutate({ ...values, invitationToken, turnstileToken });
  };

  return (
    <div>
      <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">{t('title')}</h2>
      <p className="mt-6 text-lg text-[#68717c] sm:text-xl">
        {t('subtitle')}
      </p>
      <div className="mt-9">
        {hasPendingSignature && (
          <div className="mb-4 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg px-4 py-2 text-sm dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900">
            {t('pendingSignature')}
          </div>
        )}
        <Form onSubmit={handleSubmit(submitRegistration)}>
          <FieldGroup className="gap-6 [&_[data-slot=field-label]]:text-base [&_[data-slot=field-label]]:font-medium [&_[data-slot=field-error]]:mt-1 [&_[data-slot=field-error]]:font-medium [&_[data-slot=field-label]]:text-[#202733] [&_[data-password-toggle]]:text-[#68717c] [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-lg [&_[data-slot=input]]:border-[#d1d1d1] [&_[data-slot=input]]:bg-white [&_[data-slot=input]]:px-4 [&_[data-slot=input]]:pr-12 [&_[data-slot=input]]:text-base [&_[data-slot=input]]:text-[#202733] [&_[data-slot=input]]:placeholder:text-[#777]">
            <TextField
              id="firstName"
              label={t('firstNameLabel')}
              autoComplete="given-name"
              error={errors.firstName}
              {...registerField('firstName', {
                onBlur: (event) =>
                  setValue('firstName', formatPersonName(event.target.value)),
              })}
            />

            <TextField
              id="lastName"
              label={t('lastNameLabel')}
              autoComplete="family-name"
              error={errors.lastName}
              {...registerField('lastName', {
                onBlur: (event) =>
                  setValue('lastName', formatPersonName(event.target.value)),
              })}
            />

            <TextField
              id="email"
              label={t('emailLabel')}
              type="email"
              autoComplete="email"
              placeholder={t('emailPlaceholder')}
              error={errors.email}
              {...registerField('email')}
            />

            <TextField
              id="nationalId"
              label={t('nationalIdLabel')}
              placeholder="PELJ850101HDFRNN08"
              maxLength={18}
              error={errors.nationalId}
              {...registerField('nationalId')}
            />

            <TextField
              id="rfc"
              label={t('taxIdLabel')}
              placeholder="PELJ850101ABC"
              maxLength={13}
              error={errors.taxId}
              {...registerField('taxId')}
            />

            <TextField
              id="password"
              label={t('passwordLabel')}
              description={t('passwordHint')}
              type="password"
              autoComplete="new-password"
              error={errors.password}
              {...registerField('password')}
            />

            <TextField
              id="confirmPassword"
              label={t('confirmPasswordLabel')}
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              {...registerField('confirmPassword')}
            />

            <FormCheckbox
              control={control}
              name="acceptedTerms"
              id="acceptedTerms"
              label={
                <span className="font-normal">
                  {t.rich('acceptTerms', {
                    terms: (chunks) => <LegalLink href={termsUrl}>{chunks}</LegalLink>,
                    privacy: (chunks) => <LegalLink href={privacyUrl}>{chunks}</LegalLink>,
                  })}
                </span>
              }
            />

            <TurnstileWidget
              ref={turnstileRef}
              siteKey={turnstileSiteKey}
              onVerify={(token) => {
                setTurnstileToken(token);
                setTurnstileUnavailable(false);
                setTurnstileError(null);
              }}
              onExpire={() => {
                setTurnstileToken(null);
                setTurnstileError(t('captchaRequired'));
              }}
              onError={() => {
                setTurnstileToken(null);
                setTurnstileUnavailable(true);
                setTurnstileError(null);
              }}
            />

            {turnstileError && <ErrorAlert message={turnstileError} />}

            {registerMutation.isError && (
              <ErrorAlert
                message={getErrorMessage(
                  registerMutation.error,
                  t('registerError'),
                )}
              />
            )}

            <Button
              type="submit"
              disabled={registerMutation.isPending}
              className="mt-2 h-11 w-full rounded-lg bg-[#3a5895] text-base font-semibold text-white hover:bg-[#2a407a]"
            >
              {registerMutation.isPending
                ? t('submitting')
                : t('submit')}
            </Button>

            <p className="text-center text-base text-[#68717c] sm:text-lg">
              {t('haveAccount')}{' '}
              <Link href="/login" className="text-[#3a5895] underline-offset-2 hover:text-[#2a407a] hover:underline focus-visible:underline">
                {t('signIn')}
              </Link>
            </p>
          </FieldGroup>
        </Form>
      </div>
    </div>
  );
}
