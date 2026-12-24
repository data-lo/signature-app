'use client';

import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { SigningSessionStatus } from './signing-session';

/** Estados que no montan un flujo, más `UNSUPPORTED` (tipo de firma sin flujo registrado). */
export type SigningStatusViewKind =
  Exclude<SigningSessionStatus, 'ACTIVE'> | 'UNSUPPORTED';

/** Título y texto de cada estado. Nunca mencionan el documento: un enlace muerto no lo publica. */
export const SIGNING_STATUS_COPY: Record<
  Exclude<SigningStatusViewKind, 'LOADING'>,
  { title: MessageKey; message: MessageKey }
> = {
  INVALID: {
    title: 'publicSigning.status.INVALID.title',
    message: 'publicSigning.status.INVALID.message',
  },
  EXPIRED: {
    title: 'publicSigning.status.EXPIRED.title',
    message: 'publicSigning.status.EXPIRED.message',
  },
  REVOKED: {
    title: 'publicSigning.status.REVOKED.title',
    message: 'publicSigning.status.REVOKED.message',
  },
  ALREADY_SIGNED: {
    title: 'publicSigning.status.ALREADY_SIGNED.title',
    message: 'publicSigning.status.ALREADY_SIGNED.message',
  },
  DOCUMENT_CANCELLED: {
    title: 'publicSigning.status.DOCUMENT_CANCELLED.title',
    message: 'publicSigning.status.DOCUMENT_CANCELLED.message',
  },
  UNAVAILABLE: {
    title: 'publicSigning.status.UNAVAILABLE.title',
    message: 'publicSigning.status.UNAVAILABLE.message',
  },
  WAITING_FOR_PREVIOUS_SIGNER: {
    title: 'publicSigning.status.WAITING_FOR_PREVIOUS_SIGNER.title',
    message: 'publicSigning.status.WAITING_FOR_PREVIOUS_SIGNER.message',
  },
  ACCOUNT_REQUIRED: {
    title: 'publicSigning.status.ACCOUNT_REQUIRED.title',
    message: 'publicSigning.status.ACCOUNT_REQUIRED.message',
  },
  SESSION_EXPIRED: {
    title: 'publicSigning.status.SESSION_EXPIRED.title',
    message: 'publicSigning.status.SESSION_EXPIRED.message',
  },
  UNSUPPORTED: {
    title: 'publicSigning.status.UNSUPPORTED.title',
    message: 'publicSigning.status.UNSUPPORTED.message',
  },
  ERROR: {
    title: 'publicSigning.status.ERROR.title',
    message: 'publicSigning.status.ERROR.message',
  },
};

interface SigningSessionStatusViewProps {
  kind: SigningStatusViewKind;
  /** Reintento; sólo se ofrece en `ERROR`. */
  retrying?: boolean;
  onRetry?: () => void;
}

/**
 * Estado controlado de la pantalla pública de firma: carga, invitación inválida, vencida,
 * revocada, firma completada, documento cancelado o no disponible, tipo de firma no soportado o
 * error inesperado. Ninguno muestra el PDF ni datos del documento.
 *
 * @param props.kind - Estado a mostrar.
 * @param props.onRetry - Reintento para `ERROR`.
 * @returns La tarjeta del estado.
 *
 * @example
 * ```tsx
 * <SigningSessionStatusView kind="EXPIRED" />
 * ```
 */
export default function SigningSessionStatusView({
  kind,
  retrying,
  onRetry,
}: SigningSessionStatusViewProps) {
  const t = useTranslations();
  if (kind === 'LOADING') {
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t('publicSigning.validatingInvitation')}
      </p>
    );
  }

  const { title, message } = SIGNING_STATUS_COPY[kind];

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>{t(title)}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p
          role={kind === 'ERROR' ? 'alert' : 'status'}
          className="text-sm text-muted-foreground"
        >
          {t(message)}
        </p>
        {kind === 'ERROR' && onRetry && (
          <Button type="button" variant="secondary" isLoading={retrying} onClick={onRetry}>
            {t('common.actions.retry')}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
