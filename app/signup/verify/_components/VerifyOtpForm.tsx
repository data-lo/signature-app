'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { TextField } from '@/components/form/text-field';
import { getErrorMessage } from '@/lib/error-handler';
import { setAuthToken } from '@/lib/cookies';
import { resolvePublicSigningDestination } from '@/lib/public-signing-context';
import { DEFAULT_AUTHENTICATED_ROUTE } from '@/lib/auth-redirect';
import {
  getPendingRegistrationContext,
  setPendingRegistrationContext,
  clearPendingRegistrationContext,
  type PendingRegistrationContext,
} from '@/lib/pending-registration-context';
import { verifyOtpRequest, resendOtpRequest } from '../../_requests';
import { verifyOtpSchema, type VerifyOtpFormValues } from '../_schemas';
import { Form } from '@/components/form/form';
import EditPreRegistrationForm from './EditPreRegistrationForm';
import { getPendingOrganizationInvitation, invitationPath } from '@/lib/pending-organization-invitation';

type ResendState = 'idle' | 'sending' | 'sent' | 'error';

export default function VerifyOtpForm() {
  const t = useTranslations('auth.signup.verify');
  const router = useRouter();
  const [context, setContext] = useState<PendingRegistrationContext | null>(
    null,
  );
  const [isReady, setIsReady] = useState(false);
  const [resendState, setResendState] = useState<ResendState>('idle');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [updatedNotice, setUpdatedNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<VerifyOtpFormValues>({ resolver: zodResolver(verifyOtpSchema) });

  useEffect(() => {
    const stored = getPendingRegistrationContext();
    if (!stored) {
      // Llegó directo a la URL sin haberse registrado (o sin haber intentado loguearse con una
      // cuenta pendiente) — no hay a qué correo verificar.
      router.replace('/signup');
      return;
    }
    setContext(stored);
    setIsReady(true);
  }, [router]);

  async function onSubmit(values: VerifyOtpFormValues) {
    if (!context) return;

    setVerifyError(null);
    setIsVerifying(true);
    try {
      const result = await verifyOtpRequest(context.email, values.code);
      clearPendingRegistrationContext();
      setAuthToken(result.token);
      // Si se registró desde una invitación de firma, se vincula y vuelve a ese documento (o a la
      // pantalla pública si el backend no confirma la vinculación).
      const organizationInvitation = getPendingOrganizationInvitation();
      window.location.href =
        (organizationInvitation ? invitationPath(organizationInvitation) : null) ??
        (await resolvePublicSigningDestination()) ??
        DEFAULT_AUTHENTICATED_ROUTE;
    } catch (error) {
      setVerifyError(
        getErrorMessage(
          error,
          t('verifyError'),
        ),
      );
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    if (!context) return;

    setResendState('sending');
    try {
      const result = await resendOtpRequest(context.email);
      const nextContext: PendingRegistrationContext = {
        email: result.email,
        maskedEmail: result.maskedEmail,
        isNewPreRegistration: false,
      };
      setPendingRegistrationContext(nextContext);
      setContext(nextContext);
      setResendState('sent');
    } catch {
      setResendState('error');
    }
  }

  /** Tras corregir los datos, el correo pendiente de verificar puede ser otro. */
  function handleUpdated(result: { email: string; maskedEmail: string }) {
    const nextContext: PendingRegistrationContext = {
      email: result.email,
      maskedEmail: result.maskedEmail,
      isNewPreRegistration: false,
    };
    setPendingRegistrationContext(nextContext);
    setContext(nextContext);
    setIsEditing(false);
    setResendState('idle');
    setVerifyError(null);
    setUpdatedNotice(
      t('updatedNotice', { maskedEmail: result.maskedEmail }),
    );
  }

  if (!isReady || !context) {
    return null;
  }

  if (isEditing) {
    return (
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle>{t('editTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            {t('editDescription')}
          </p>
          <EditPreRegistrationForm
            currentEmail={context.email}
            onUpdated={handleUpdated}
            onCancel={() => setIsEditing(false)}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-md w-full">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {updatedNotice && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
            {updatedNotice}
          </div>
        )}

        {!context.isNewPreRegistration && (
          <div className="mb-4 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg px-4 py-2 text-sm dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900">
            {t.rich('existingPreRegistration', {
              maskedEmail: context.maskedEmail,
              strong: (chunks) => <strong>{chunks}</strong>,
            })}
          </div>
        )}

        <p className="mb-4 text-sm text-muted-foreground">
          {t.rich('description', {
            maskedEmail: context.maskedEmail,
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </p>

        <Form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup>
            <TextField
              id="code"
              label={t('codeLabel')}
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              error={errors.code}
              {...register('code')}
            />

            {verifyError && <ErrorAlert message={verifyError} />}

            <Button size="lg" fullWidth disabled={resendState === 'sending'} isLoading={isVerifying} loadingText={t('submitting')} type="submit">
              {t('submit')}
            </Button>

            <Button
              size="lg"
              fullWidth
              isLoading={resendState === 'sending'}
              loadingText={t('resending')}
              type="button"
              variant="secondary"
              disabled={isVerifying}
              onClick={handleResend}
            >
              {t('resend')}
            </Button>

            {/* Salida para el correo con un error de dedo: reenviar el código no sirve de nada
                si la dirección no existe, y volver a registrarse tampoco (el CURP ya está
                tomado por este mismo pre-registro). */}
            <Button
              fullWidth
              type="button"
              variant="ghost"
              onClick={() => {
                setUpdatedNotice(null);
                setIsEditing(true);
              }}
            >
              {t('wrongEmail')}
            </Button>

            {resendState === 'sent' && (
              <p className="text-sm text-center text-emerald-600">
                {t('resent')}
              </p>
            )}
            {resendState === 'error' && (
              <ErrorAlert message={t('resendError')} />
            )}
          </FieldGroup>
        </Form>
      </CardContent>
    </Card>
  );
}
