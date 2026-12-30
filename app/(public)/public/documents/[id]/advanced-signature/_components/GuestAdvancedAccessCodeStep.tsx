'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/form/text-field';
import { getErrorMessage } from '@/lib/error-handler';
import { maskEmail } from '../../biometric-signature/_components/GuestAccessCodeStep';
import type { GuestAccess, GuestInvitation } from '../_requests';
import {
  useRequestGuestAdvancedAccessCode,
  useVerifyGuestAdvancedAccessCode,
} from '../_hooks/useGuestAdvancedSignature';

interface GuestAdvancedAccessCodeStepProps {
  documentId: string;
  invitation: GuestInvitation;
  /** Correo enmascarado por el backend; si no viene, se enmascara el del enlace. */
  maskedEmail?: string;
  /** Acceso canjeado: quien monta este paso lo guarda y avanza. */
  onVerified: (access: GuestAccess) => void;
}

/**
 * Paso del invitado que firma sin cuenta: acreditar que controla el correo de la invitación con un
 * código que le llega ahí. El código sólo acredita el correo; lo que autoriza la firma es el acceso
 * temporal que se emite al canjearlo.
 *
 * Mismo recorrido que el paso biométrico (`GuestAccessCodeStep`), contra los endpoints de Firma
 * Avanzada: los dos códigos y los dos accesos son independientes.
 */
export default function GuestAdvancedAccessCodeStep({
  documentId,
  invitation,
  maskedEmail,
  onVerified,
}: GuestAdvancedAccessCodeStepProps) {
  const t = useTranslations('publicSigning');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [emailDelivered, setEmailDelivered] = useState(true);
  const request = useRequestGuestAdvancedAccessCode(documentId, invitation);
  const verify = useVerifyGuestAdvancedAccessCode(
    documentId,
    invitation,
    onVerified,
  );
  const destination =
    maskedEmail ??
    (invitation.email
      ? maskEmail(invitation.email)
      : t('guest.yourInvitationEmail'));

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
      <p className="text-sm">
        {t.rich('guest.advancedCodeDescription', {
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
          {emailDelivered ? (
            <p role="status" className="text-xs text-muted-foreground">
              {t('code.sent', { email: destination })}
            </p>
          ) : (
            <ErrorAlert message={t('code.undelivered')} />
          )}
          <TextField
            id="advanced-access-code"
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
