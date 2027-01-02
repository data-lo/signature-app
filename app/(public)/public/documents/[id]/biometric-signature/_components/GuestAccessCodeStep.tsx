'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/form/text-field';
import { getErrorMessage } from '@/lib/error-handler';
import type { GuestAccess, GuestInvitation } from '../_requests';
import {
  useRequestGuestAccessCode,
  useVerifyGuestAccessCode,
} from '../_hooks/useGuestBiometricSignature';

interface GuestAccessCodeStepProps {
  documentId: string;
  invitation: GuestInvitation;
  /** Acceso canjeado: quien monta este paso lo guarda y avanza. */
  onVerified: (access: GuestAccess) => void;
  /** Aviso a mostrar arriba (p. ej. "tu acceso venció"), o `null`. */
  notice: string | null;
  /**
   * Correo invitado ya enmascarado por el backend. Tiene prioridad sobre el de la URL, que puede
   * faltar.
   */
  maskedEmail?: string;
}

/**
 * Oculta el correo dejando la primera letra y el dominio, para confirmar a dónde va el código sin
 * mostrarlo completo en una pantalla que alguien más puede estar viendo.
 *
 * @param email - Correo de la invitación.
 * @returns El correo enmascarado.
 *
 * @example
 * ```ts
 * maskEmail('ana.lopez@correo.mx'); // 'a•••@correo.mx'
 * ```
 */
export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!user || !domain) return email;
  return `${user[0]}•••@${domain}`;
}

/**
 * Primer paso del invitado sin cuenta: demostrar que controla el correo de la invitación con un
 * código que le llega ahí. El enlace del correo, por sí solo, no da acceso a nada.
 *
 * No pide registrarse ni iniciar sesión.
 */
export default function GuestAccessCodeStep({
  documentId,
  invitation,
  onVerified,
  notice,
  maskedEmail,
}: GuestAccessCodeStepProps) {
  const t = useTranslations('publicSigning');
  const destination =
    maskedEmail ??
    (invitation.email
      ? maskEmail(invitation.email)
      : t('guest.yourInvitationEmail'));
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [emailDelivered, setEmailDelivered] = useState(true);
  const request = useRequestGuestAccessCode(documentId, invitation);
  const verify = useVerifyGuestAccessCode(documentId, invitation, onVerified);

  function sendCode() {
    request.mutate(undefined, {
      onSuccess: (data) => {
        setSent(true);
        setEmailDelivered(data.emailDelivered);
      },
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <p
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          {notice}
        </p>
      )}

      <p className="text-sm">
        {t.rich('guest.biometricCodeDescription', {
          email: destination,
          strong: (chunks) => <span className="font-medium">{chunks}</span>,
        })}
      </p>

      {!sent ? (
        <Button fitLabel isLoading={request.isPending} loadingText={t('code.sending')} type="button" onClick={sendCode}>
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
          {!emailDelivered && (
            <ErrorAlert message={t('code.undelivered')} />
          )}
          <TextField
            id="biometric-access-code"
            label={t('code.label')}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder={t('code.placeholder')}
            aria-label={t('code.label')}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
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
            onClick={sendCode}
          >
            {t('code.resend')}
          </Button>
        </form>
      )}
    </div>
  );
}
