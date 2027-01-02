'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TextField } from '@/components/form/text-field';
import { getErrorMessage } from '@/lib/error-handler';
import {
  requestInvitationCodeRequest,
  verifyInvitationCodeRequest,
} from './invitation-requests';

interface InvitationCodeStepProps {
  /** Nombre del documento, si se conoce. */
  documentName?: string;
  /** Correo de la invitación, enmascarado por el backend. Nunca se pide ni se edita aquí. */
  maskedEmail: string;
  /** Se llama cuando el código es válido: el backend ya dejó la cookie de la sesión. */
  onVerified: () => void;
}

/**
 * Validación del correo de la invitación, ANTES de ver el documento o firmar. Igual para los dos
 * orígenes (correo y portal del tercero): el código siempre va al correo guardado de la invitación,
 * que aquí sólo se muestra enmascarado. Quien abra un enlace ajeno no recibe el código.
 *
 * @param props - Documento, correo enmascarado y aviso de validación.
 * @returns El paso del código.
 *
 * @example
 * ```tsx
 * <InvitationCodeStep maskedEmail="a***@correo.com" onVerified={openSession} />
 * ```
 */
export default function InvitationCodeStep({
  documentName,
  maskedEmail,
  onVerified,
}: InvitationCodeStepProps) {
  const t = useTranslations('publicSigning');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [emailDelivered, setEmailDelivered] = useState(true);
  const request = useMutation({
    mutationFn: requestInvitationCodeRequest,
    onSuccess: (data) => {
      setSent(true);
      setEmailDelivered(data.emailDelivered);
    },
  });
  const verify = useMutation({
    mutationFn: verifyInvitationCodeRequest,
    onSuccess: () => onVerified(),
  });

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader className="gap-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t('code.title')}
        </p>
        <CardTitle className="break-words">
          {documentName
            ? t('aboutToSign', { documentName })
            : t('pageTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm">
          {t.rich('code.description', {
            email: maskedEmail,
            strong: (chunks) => <span className="font-medium">{chunks}</span>,
          })}
        </p>

        {request.isError && (
          <ErrorAlert message={<>
            {getErrorMessage(request.error, t('code.sendFailed'))}
          </>} />
        )}

        {!sent ? (
          <Button
            fitLabel
            isLoading={request.isPending}
            loadingText={t('code.sending')}
            type="button"
            onClick={() => request.mutate()}
          >
            <Mail aria-hidden />
            {t('code.send')}
          </Button>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              verify.mutate(code.trim());
            }}
          >
            {emailDelivered ? (
              <p role="status" className="text-xs text-muted-foreground">
                {t('code.sent', { email: maskedEmail })}
              </p>
            ) : (
              <ErrorAlert message={t('code.undelivered')} />
            )}
            <TextField
              id="invitation-code"
              label={t('code.label')}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder={t('code.placeholder')}
              aria-label={t('code.label')}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ''))
              }
            />
            {verify.isError && (
              <ErrorAlert message={<>
                {getErrorMessage(verify.error, t('code.invalid'))}
              </>} />
            )}
            <Button
              isLoading={verify.isPending}
              loadingText={t('code.verifying')}
              type="submit"
              disabled={request.isPending || code.trim().length !== 6}
            >
              {t('code.verify')}
            </Button>
            <Button
              fitLabel
              isLoading={request.isPending}
              loadingText={t('code.sending')}
              type="button"
              variant="secondary"
              disabled={verify.isPending}
              onClick={() => request.mutate()}
            >
              {t('code.resend')}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
