'use client';

import type { MessageKey } from '@/lib/i18n/global-translator';
import { GEOLOCATION_UNKNOWN_REASON } from '@/lib/hooks/geolocation-error-messages';
import { translate } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import BiometricSignaturePanel from '@/components/biometric-signature/BiometricSignaturePanel';
import { useGeolocation } from '@/lib/hooks/useGeolocation';
import { GEOLOCATION_ERROR_MESSAGES } from '@/lib/hooks/geolocation-error-messages';
import type { GuestInvitation } from '../_requests';
import { useGuestAccess } from '../_hooks/useGuestAccess';
import {
  isGuestAccessExpired,
  useGuestBiometricSession,
  useGuestSigningDocument,
  useStartGuestBiometricSession,
} from '../_hooks/useGuestBiometricSignature';
import GuestAccessCodeStep from './GuestAccessCodeStep';
import SigningDocumentWorkspace from '@/app/(public)/_signing/SigningDocumentWorkspace';

const EXPIRED_ACCESS_NOTICE: MessageKey = 'publicSigning.guest.accessExpired';

interface PublicBiometricSigningFlowProps {
  documentId: string;
  /** Colaborador y correo del enlace de invitación; `null` si el enlace llegó incompleto. */
  invitation: GuestInvitation | null;
  /** Correo invitado enmascarado por el backend, para el paso del código. */
  maskedEmail?: string;
  /** Se llama una vez, cuando el backend da la firma por completada. */
  onSigned?: (result: { documentCompleted: boolean }) => void;
  /** Se llama si no se pudo iniciar la sesión de Didit por un fallo que no es del acceso. */
  onError?: (error: unknown) => void;
}

/**
 * Firma biométrica de un invitado sin cuenta, de punta a punta:
 *
 * 1. Valida la posesión de la invitación con un código enviado al correo.
 * 2. Muestra el documento que se le pide firmar.
 * 3. Con su consentimiento y su ubicación, abre la sesión de Didit (identificación + prueba de vida
 *    + comparación facial) y muestra el QR o el enlace.
 * 4. Sondea el estado hasta el desenlace. Lo decide el webhook de Didit, nunca esta pantalla.
 *
 * Un acceso vencido (401) no manda a iniciar sesión: vuelve al paso 1.
 */
export default function PublicBiometricSigningFlow({
  documentId,
  invitation,
  maskedEmail,
  onSigned,
  onError,
}: PublicBiometricSigningFlowProps) {
  const t = useTranslations('publicSigning');
  const { access, loaded, save, clear } = useGuestAccess(documentId);
  const [notice, setNotice] = useState<string | null>(null);
  const [geoBlockedReason, setGeoBlockedReason] = useState<string | null>(null);
  const { status: geoStatus, requestLocation } = useGeolocation();

  const token = access?.accessToken ?? null;
  const documentQuery = useGuestSigningDocument(documentId, token);
  const sessionQuery = useGuestBiometricSession(documentId, token);
  const start = useStartGuestBiometricSession(documentId, token);

  /** Cualquier 401 de las peticiones con token significa que el acceso ya no sirve. */
  const accessExpired = [
    documentQuery.error,
    sessionQuery.error,
    start.error,
  ].some(isGuestAccessExpired);
  useEffect(() => {
    if (!accessExpired) return;
    clear();
    setNotice(translate(EXPIRED_ACCESS_NOTICE));
  }, [accessExpired, clear]);

  async function handleStart() {
    const { coords, error } = await requestLocation();
    if (error || !coords) {
      const reason = translate(
        error ? GEOLOCATION_ERROR_MESSAGES[error] : GEOLOCATION_UNKNOWN_REASON,
      );
      setGeoBlockedReason(reason);
      toast.error(translate('common.geolocation.cannotSign', { reason }));
      return;
    }
    setGeoBlockedReason(null);
    start.mutate(coords, {
      onError: (startError) => {
        if (!isGuestAccessExpired(startError)) onError?.(startError);
      },
    });
  }

  const signedNotified = useRef(false);
  const completedSession = sessionQuery.data?.signatureCompleted
    ? sessionQuery.data
    : null;
  useEffect(() => {
    if (!completedSession || signedNotified.current) return;
    signedNotified.current = true;
    onSigned?.({
      documentCompleted: Boolean(completedSession.documentCompleted),
    });
  }, [completedSession, onSigned]);

  if (!loaded) {
    return null;
  }

  if (!access) {
    /**
     * Sin invitación en la URL sólo se puede seguir con un acceso ya canjeado en esta pestaña: es
     * el caso de volver de Didit, cuyo callback no lleva el correo ni el colaborador.
     */
    if (!invitation) {
      return (
        <Card className="mx-auto w-full max-w-md">
          <CardHeader>
            <CardTitle>{t('guest.invalidLink')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {t('guest.invalidLinkDescription')}
            </p>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle>{t('guest.biometricTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <GuestAccessCodeStep
            documentId={documentId}
            invitation={invitation}
            notice={notice}
            maskedEmail={maskedEmail}
            onVerified={(next) => {
              setNotice(null);
              save(next);
            }}
          />
        </CardContent>
      </Card>
    );
  }

  if (documentQuery.isLoading) {
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t('loadingDocument')}
      </p>
    );
  }

  const document = documentQuery.data;
  if (!document) {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardContent className="pt-6">
          <ErrorAlert message={<>
            {t('guest.documentError')}
          </>} />
        </CardContent>
      </Card>
    );
  }

  const session = sessionQuery.data ?? null;
  const signed = Boolean(session?.signatureCompleted);

  return (
    <SigningDocumentWorkspace fileUrl={document.fileUrl}>
      <Card>
        <CardHeader>
          <CardTitle className="break-words text-base">
            {document.fileName}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {document.canSign || session ? (
            <BiometricSignaturePanel
              session={session}
              isLoading={sessionQuery.isLoading}
              geoBlockedReason={geoBlockedReason}
              isRequestingLocation={geoStatus === 'requesting'}
              isStarting={start.isPending}
              onStart={() => void handleStart()}
              verificationScope="document"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('errors.SIGNING_NOT_AVAILABLE')}
            </p>
          )}
          {signed && (
            <p className="text-sm text-muted-foreground">
              {session?.documentCompleted
                ? t('completed.all')
                : t('completed.others')}
            </p>
          )}
        </CardContent>
      </Card>
    </SigningDocumentWorkspace>
  );
}
