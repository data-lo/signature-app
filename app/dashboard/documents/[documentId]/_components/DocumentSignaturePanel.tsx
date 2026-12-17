'use client';

import { translate, type MessageKey, type Translate } from '@/lib/i18n/global-translator';
import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import SignatureVerificationCard, {
  type SignatureVerificationProps,
} from './SignatureVerificationCard';
import BiometricSignaturePanel, {
  type BiometricSigningProps,
} from '@/components/biometric-signature/BiometricSignaturePanel';
import AdvancedSignaturePreparation from './AdvancedSignaturePreparation';
import ShareDocumentLinkAction from './ShareDocumentLinkAction';
import type { ShareLinkStatus } from '../_hooks/useShareDocumentLink';

export interface DocumentSigningProps {
  /** Motivo por el que la ubicación no pudo obtenerse; bloquea la firma hasta corregirlo. */
  geoBlockedReason: string | null;
  isRequestingLocation: boolean;
  isSigning: boolean;
  /** El firmante firma con FIEL: el botón dice "Firmar" y se muestra qué debe preparar. */
  isAdvancedSignature: boolean;
  onSign: () => void;
}

interface DocumentSignaturePanelProps {
  /** Firma simple exigida y todavía sin configurar: todo el bloque de acciones queda inerte. */
  needsSimpleSignatureSetup: boolean;
  /** true mientras falte autorizar la firma con el código de validación. */
  requiresVerification: boolean;
  canReject: boolean;
  verification: SignatureVerificationProps;
  signing: DocumentSigningProps;
  /**
   * Sólo para un firmante con firma BIOMETRIC: reemplaza "Continuar a firmar" por el flujo de
   * Didit. `undefined` para los demás tipos de firma.
   */
  biometric?: BiometricSigningProps;
  /**
   * El firmante biométrico intentó firmar sin haber verificado su identidad: se muestra el
   * `ErrorAlert` con el camino a "Identidad y firma" y la sesión de Didit no se abre.
   */
  biometricIdentityRequired?: boolean;
  onRejectClick: () => void;
  /** Acción secundaria: acompaña la firma para mantener el flujo en un único panel. */
  share: {
    status: ShareLinkStatus;
    publicUrl: string | null;
    onShare: () => void;
    onDismissFallback: () => void;
  };
}

/** Título del aviso de firma biométrica sin identidad verificada. */
export const BIOMETRIC_IDENTITY_REQUIRED_TITLE: MessageKey =
  'documentDetail.biometricIdentity.title';

/** Mensaje del aviso de firma biométrica sin identidad verificada. */
export const BIOMETRIC_IDENTITY_REQUIRED_MESSAGE: MessageKey =
  'documentDetail.biometricIdentity.message';

function signButtonLabel(
  {
  isRequestingLocation,
  isSigning,
  isAdvancedSignature,
  geoBlockedReason,
  }: DocumentSigningProps,
  t: Translate = translate,
): string {
  if (isRequestingLocation) return t('documentDetail.sign.gettingLocation');
  if (isSigning) return t('documentDetail.sign.signing');
  if (geoBlockedReason) return t('documentDetail.sign.retryWithLocation');
  return isAdvancedSignature
    ? t('documentDetail.sign.sign')
    : t('documentDetail.sign.continueToSign');
}

/**
 * Acciones del firmante: autorizar con código si aplica, firmar y rechazar.
 *
 * Lo único que se bloquea sin credencial configurada es firmar: el aviso "Configurar mi firma" y
 * el botón "Rechazar documento" quedan FUERA del bloque inerte.
 *
 * Bug corregido: antes el bloque inerte envolvía todo, incluido rechazar, y el único camino para
 * desbloquearse estaba dentro del diálogo "Firma no configurada", que se puede cerrar y no
 * vuelve a abrirse — al cerrarlo la pantalla quedaba sin ninguna acción posible.
 */
export default function DocumentSignaturePanel({
  needsSimpleSignatureSetup,
  requiresVerification,
  canReject,
  verification,
  signing,
  biometric,
  biometricIdentityRequired = false,
  onRejectClick,
  share,
}: DocumentSignaturePanelProps) {
  const t = useTranslations('documentDetail');
  const tr = useTranslate();
  return (
    <section
      aria-label={t('sign.actions')}
      className="flex flex-col gap-4 rounded-xl bg-card p-4"
    >
      {needsSimpleSignatureSetup && (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <p>
            {t('sign.simpleSetupRequired')}
          </p>
          <Button
            nativeButton={false}
            size="sm"
            render={<Link href="/dashboard/personal-documents/identity" />}
          >
            {t('sign.setUpMySignature')}
          </Button>
        </div>
      )}

      <div
        inert={needsSimpleSignatureSetup}
        aria-disabled={needsSimpleSignatureSetup}
        className={
          needsSimpleSignatureSetup
            ? 'pointer-events-none flex flex-col gap-3 opacity-50 select-none'
            : 'flex flex-col gap-3'
        }
      >
        {requiresVerification && (
          <SignatureVerificationCard {...verification} />
        )}

        {/*
          El código de verificación va ANTES también en la firma biométrica: el backend lo exige
          para abrir la sesión de Didit, no sólo para registrar la firma.
        */}
        {!requiresVerification && biometric && biometricIdentityRequired && (
          <ErrorAlert
            title={tr(BIOMETRIC_IDENTITY_REQUIRED_TITLE)}
            message={
              <>
                <p>{tr(BIOMETRIC_IDENTITY_REQUIRED_MESSAGE)}</p>
                <Link
                  href="/dashboard/personal-documents/identity"
                  className="font-medium underline underline-offset-3"
                >
                  {t('biometricIdentity.verify')}
                </Link>
              </>
            }
          />
        )}

        {!requiresVerification && biometric && (
          <BiometricSignaturePanel {...biometric} />
        )}

        {!requiresVerification && !biometric && (
          <div className="flex flex-col gap-2">
            {signing.isAdvancedSignature && (
              <>
                <p className="text-sm font-medium">{t('sign.methodFiel')}</p>
                <AdvancedSignaturePreparation />
              </>
            )}
            <p className="text-xs text-muted-foreground">
              {t('sign.locationNotice')}
            </p>
            {signing.geoBlockedReason && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {t('sign.locationBlocked', { reason: signing.geoBlockedReason })}
              </div>
            )}
            <Button
              type="button"
              className="w-full"
              disabled={signing.isRequestingLocation || signing.isSigning}
              onClick={signing.onSign}
            >
              {signButtonLabel(signing, tr)}
            </Button>
          </div>
        )}
      </div>

      <ShareDocumentLinkAction {...share} compact />

      {/*
        "Rechazar documento" vive FUERA del bloque inerte, y fuera también del bloque que exige
        la verificación confirmada.

        Rechazar es negarse a firmar, no firmar: no produce ninguna firma, así que no necesita
        ni el código de 2FA ni la credencial configurada — el backend no pide ninguna de las dos
        para `POST /signing-workflows/:workflowId/decline`. Las dos veces que estuvo dentro de un bloque
        bloqueado el resultado fue el mismo: un firmante sin salida y un documento esperando
        para siempre una respuesta que esa persona no podía dar.
      */}
      {canReject && (
        <div className="border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            className="w-full border-destructive/50 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={onRejectClick}
          >
            {t('rejectDocument')}
          </Button>
        </div>
      )}
    </section>
  );
}
