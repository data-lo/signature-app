'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, Loader2, MapPinned, RotateCcw, ScanFace, TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Label } from '@/components/ui/label';
import { BiometricSignatureStatus } from '@/lib/enums/document';
import type { BiometricSignatureSession } from '@/lib/biometric-signature';
import VerificationQrPanel from '@/app/dashboard/personal-documents/identity/_components/VerificationQrPanel';

/**
 * Lo que la pantalla muestra de la firma biométrica: pendiente, en proceso (Didit ya tiene la
 * captura o la está revisando y falta su respuesta), aprobada, rechazada, expirada y reintento,
 * más "sin iniciar" y "firmada".
 */
export type BiometricSignatureViewKind =
  | 'idle'
  | 'pending'
  | 'processing'
  | 'approved'
  | 'signed'
  | 'declined'
  | 'expired'
  | 'retry';

/**
 * Traduce el último intento a lo que se dibuja.
 *
 * `signed` cuando la firma ya quedó registrada, aunque el intento siga diciendo APPROVED: la
 * aprobación sola todavía no es una firma. FAILED es "reintento": la sesión no pudo crearse, o la
 * aprobación llegó pero la firma no pudo registrarse.
 *
 * @param session - Último intento, o `null`/`undefined` si no hay.
 * @returns El estado de la vista.
 *
 * @example
 * ```ts
 * toBiometricSignatureViewKind({ status: 'IN_PROGRESS', signatureCompleted: false, … }); // 'processing'
 * ```
 */
export function toBiometricSignatureViewKind(
  session: BiometricSignatureSession | null | undefined,
): BiometricSignatureViewKind {
  if (!session) return 'idle';
  if (session.signatureCompleted) return 'signed';

  switch (session.status) {
    case BiometricSignatureStatus.Pending:
      return 'pending';
    case BiometricSignatureStatus.InProgress:
      return 'processing';
    case BiometricSignatureStatus.Approved:
      return 'approved';
    case BiometricSignatureStatus.Declined:
      return 'declined';
    case BiometricSignatureStatus.Expired:
      return 'expired';
    default:
      return 'retry';
  }
}

/**
 * Único mensaje para cualquier fallo de la validación (rechazo de Didit, prueba faltante, firma que
 * no pudo registrarse…). El detalle técnico queda en el log del backend, nunca en pantalla.
 */
export const BIOMETRIC_VALIDATION_FAILED_MESSAGE =
  'No se pudo completar la validación de identidad y prueba de vida';

/** La liga de Didit venció por tiempo (con o sin webhook de vencimiento). */
export const BIOMETRIC_LINK_EXPIRED_MESSAGE =
  'El enlace anterior caducó por tiempo. Inténtalo nuevamente.';

/** Aviso sobre la liga nueva que la pantalla generó sola al caducar la anterior. */
export const BIOMETRIC_LINK_RENEWED_MESSAGE =
  'El enlace anterior caducó por tiempo. Generamos uno nuevo: inténtalo nuevamente.';

/** Mensaje de cada desenlace que obliga a empezar de nuevo. */
const RETRY_MESSAGES: Partial<Record<BiometricSignatureViewKind, string>> = {
  declined: BIOMETRIC_VALIDATION_FAILED_MESSAGE,
  expired:
    'La sesión de verificación se abandonó antes de completarse. Inicia una nueva para firmar.',
  retry: BIOMETRIC_VALIDATION_FAILED_MESSAGE,
};

/**
 * Indica si el intento expiró porque su liga venció por tiempo, y no porque el firmante la
 * abandonó en Didit (que también llega como EXPIRED, pero antes de `expiresAt`).
 *
 * @param session - Último intento, o `null`/`undefined`.
 * @param now - Instante de referencia en milisegundos; por defecto, el actual.
 * @returns `true` si está EXPIRED y su `expiresAt` ya pasó.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * isLinkExpiredByTime({ status: 'EXPIRED', expiresAt: '2026-12-10T10:00:00Z', … }); // true después de esa hora
 * ```
 */
export function isLinkExpiredByTime(
  session: BiometricSignatureSession | null | undefined,
  now: number = Date.now(),
): boolean {
  if (session?.status !== BiometricSignatureStatus.Expired || !session.expiresAt) {
    return false;
  }
  const expiresAt = Date.parse(session.expiresAt);
  return Number.isFinite(expiresAt) && expiresAt <= now;
}

export interface BiometricSigningProps {
  /** Último intento conocido; `null` si nunca se inició. */
  session: BiometricSignatureSession | null;
  /** Primera carga del estado: todavía no se sabe si hay una sesión abierta. */
  isLoading: boolean;
  /** Motivo por el que la ubicación no pudo obtenerse; bloquea el inicio hasta corregirlo. */
  geoBlockedReason: string | null;
  isRequestingLocation: boolean;
  isStarting: boolean;
  /** Pide la ubicación e inicia (o reinicia) la sesión con Didit. Sólo se llama con consentimiento. */
  onStart: () => void;
  /**
   * Qué validará Didit, para el texto del consentimiento: el rostro contra la identidad ya
   * verificada (`identity`) o una identificación oficial más el rostro (`document`, invitados).
   */
  verificationScope: 'identity' | 'document';
}

/**
 * Acción y seguimiento de la firma biométrica: consentimiento, "Firmar con biometría", el QR de
 * Didit mientras la prueba está en curso, y el desenlace. Sirve al firmante con cuenta y al
 * invitado.
 *
 * Esta pantalla nunca decide el resultado: lo que muestra sale del backend, que lo recibe por el
 * webhook de Didit. Volver de Didit al navegador no aprueba nada.
 */
export default function BiometricSignaturePanel({
  session,
  isLoading,
  geoBlockedReason,
  isRequestingLocation,
  isStarting,
  onStart,
  verificationScope,
}: BiometricSigningProps) {
  const consentId = useId();
  const [consented, setConsented] = useState(false);
  const kind = toBiometricSignatureViewKind(session);
  const isBusy = isRequestingLocation || isStarting;
  const linkExpiredByTime = kind === 'expired' && isLinkExpiredByTime(session);
  /**
   * Renovación automática de la liga: si la liga que el firmante pidió en ESTA pantalla caduca por
   * tiempo, se genera otra sola y se le avisa. Sólo una vez por clic (el ref se arma al iniciar y se
   * desarma al renovar), para que una pestaña olvidada no abra sesiones de Didit sin fin; y sólo con
   * el consentimiento ya dado aquí. Si la pantalla se abrió con la liga ya caducada, se muestra el
   * aviso y el firmante la renueva con un clic.
   */
  const autoRenewArmedRef = useRef(false);
  const [linkRenewed, setLinkRenewed] = useState(false);

  useEffect(() => {
    if (!linkExpiredByTime || !consented || isBusy || geoBlockedReason) return;
    if (!autoRenewArmedRef.current) return;
    autoRenewArmedRef.current = false;
    setLinkRenewed(true);
    onStart();
  }, [linkExpiredByTime, consented, isBusy, geoBlockedReason, onStart]);

  const handleStart = () => {
    autoRenewArmedRef.current = true;
    setLinkRenewed(false);
    onStart();
  };

  if (isLoading) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Consultando la firma biométrica...
      </p>
    );
  }

  const startBlock = (label: string, retry = false) => (
    <div className="flex flex-col gap-3">
      <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        <MapPinned aria-hidden="true" />
        <AlertDescription className="text-amber-900 dark:text-amber-200">
          Al confirmar, pediremos tu ubicación como evidencia para completar la firma.
        </AlertDescription>
      </Alert>
      {geoBlockedReason && (
        <ErrorAlert message={`No se puede firmar sin tu ubicación: ${geoBlockedReason}. Habilita el permiso de ubicación en tu navegador y vuelve a intentarlo.`} />
      )}
      <div className="flex items-start gap-2">
        <Checkbox
          id={consentId}
          checked={consented}
          onCheckedChange={(checked) => setConsented(checked === true)}
          disabled={isBusy}
        />
        <Label htmlFor={consentId} className="text-xs leading-snug font-normal">
          {verificationScope === 'identity'
            ? 'Acepto la captura de mi rostro en vivo y su comparación con mi identidad verificada para validar esta firma.'
            : 'Acepto la captura de mi identificación oficial y mi rostro en vivo para compararlos y validar esta firma.'}
          {' '}La imagen de mi rostro se conservará como evidencia y estará disponible en Base64 en la consulta pública del documento.
        </Label>
      </div>
      <Button
        type="button"
        className="h-11 w-full text-base font-semibold"
        disabled={isBusy || !consented}
        onClick={handleStart}
      >
        {retry ? <RotateCcw className="size-4" aria-hidden /> : <ScanFace className="size-4" aria-hidden />}
        {isRequestingLocation
          ? 'Obteniendo ubicación...'
          : isStarting
            ? 'Preparando verificación...'
            : label}
      </Button>
    </div>
  );

  if (kind === 'idle') {
    return startBlock('Firmar con biometría');
  }

  if (kind === 'declined' || kind === 'expired' || kind === 'retry') {
    return (
      <div className="flex flex-col gap-3">
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription className="text-amber-900 dark:text-amber-200">
            {linkExpiredByTime ? BIOMETRIC_LINK_EXPIRED_MESSAGE : RETRY_MESSAGES[kind]}
          </AlertDescription>
        </Alert>
        {startBlock('Reintentar', true)}
      </div>
    );
  }

  if (kind === 'signed') {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400"
      >
        <CheckCircle2 className="size-4" aria-hidden />
        Tu firma biométrica quedó registrada.
      </p>
    );
  }

  if (kind === 'approved') {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Verificación aprobada. Registrando tu firma...
      </p>
    );
  }

  if (kind === 'processing') {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          Tu validación de identidad y prueba de vida está en proceso. Esta pantalla se actualizará en cuanto recibamos la respuesta.
        </p>
        {session?.url && (
          <a
            href={session.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-[#3a5895] underline underline-offset-4"
          >
            ¿No terminaste? Vuelve a abrir la verificación
          </a>
        )}
      </div>
    );
  }

  // Pendiente: la liga está lista (o se está preparando) y nadie la ha abierto.
  return (
    <div className="flex flex-col gap-5">
      {linkRenewed && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <RotateCcw aria-hidden="true" />
          <AlertDescription className="text-amber-900 dark:text-amber-200">{BIOMETRIC_LINK_RENEWED_MESSAGE}</AlertDescription>
        </Alert>
      )}
      {session?.url ? (
        <VerificationQrPanel url={session.url} layout="signing" />
      ) : (
        <p role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Preparando la sesión de verificación...
        </p>
      )}
    </div>
  );
}
