'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { BadgeCheck, LockKeyhole, PencilLine, Signature, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/card';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { SigningCredentialStatus } from '@/lib/enums/identity';
import { SignatureCaptureChannel } from '@/lib/api/signature-capture';
import {
  useCreateSignatureCaptureSession,
  useSaveHandwrittenSignature,
} from '@/lib/hooks/useSignatureCapture';
import SignatureDrawer from '@/components/signature/SignatureDrawer';
import { SIGNATURE_DOCUMENT } from '../../_config/personal-documents.config';
import DocumentFilePreview from '../../_components/DocumentFilePreview';
import IdentityStepHeader from './IdentityStepHeader';
import DeleteConfirmDialog from '../../_components/DeleteConfirmDialog';
import { useDeleteSignatureImage } from '../_hooks/useDeleteSignatureImage';
import MobileHandoffPanel from './MobileHandoffPanel';

interface SignatureCardProps {
  status: SigningCredentialStatus;
}

/**
 * Paso 2: la rúbrica.
 *
 * **La firma se dibuja, ya no se sube.** El selector de archivo PNG se retiró de la interfaz: el
 * usuario traza su rúbrica en un canvas, aquí o en su celular escaneando un QR. El endpoint de
 * carga sigue existiendo en el backend, así que nada se rompe — sólo dejó de haber dos caminos
 * que explicar para lo mismo.
 *
 * La tarjeta se muestra siempre antes de que la firma esté disponible, para indicar qué falta
 * completar sin repetir el estado de la verificación.
 *
 * El bloqueo acá es de interfaz, no de seguridad: quien fuerce la petición se topa con el 403
 * del backend, que valida el mismo estado contra la base de datos.
 */
export default function SignatureCard({ status }: SignatureCardProps) {
  if (status === SigningCredentialStatus.Configured) {
    return <RegisteredSignature />;
  }

  if (status === SigningCredentialStatus.SignaturePending) {
    return <SignatureCapture />;
  }

  return <LockedSignature />;
}

function LockedSignature() {
  const t = useTranslations('identity.signature');
  return (
    <Card className="rounded-xl bg-muted/30 ring-1 ring-dashed ring-border [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
      <CardHeader>
        <IdentityStepHeader
          step={2}
          icon={<LockKeyhole className="size-5" />}
          title={t('lockedTitle')}
          description={t('lockedDescription')}
          status={<Badge variant="secondary">{t('badges.locked')}</Badge>}
          muted
        />
      </CardHeader>
    </Card>
  );
}

/**
 * Captura de la rúbrica: dibujarla aquí, o pasar el flujo al celular con un QR.
 *
 * Los dos caminos terminan en el mismo sitio —una sesión de captura y un PNG— así que el estado
 * que gobierna la pantalla es cuál de los dos está abierto, no dos flujos separados.
 *
 * Sólo se llega acá SIN firma registrada. Antes esta misma pantalla servía además para
 * reemplazar una existente, y por eso su título cambiaba; ese camino se retiró (ver
 * `RegisteredSignature`).
 */
function SignatureCapture() {
  const t = useTranslations('identity.signature');
  const [mode, setMode] = useState<'idle' | 'draw' | 'mobile'>('idle');

  const createSession = useCreateSignatureCaptureSession();
  const saveSignature = useSaveHandwrittenSignature();

  /**
   * Dibujar en esta misma computadora también abre una sesión de captura, por el canal DESKTOP:
   * así los dos caminos comparten endpoint, validaciones y manejo de errores en vez de que el
   * de escritorio use el alta de archivo por su cuenta.
   */
  function handleDraw() {
    setMode('draw');
    createSession.mutate(SignatureCaptureChannel.Desktop);
  }

  function handleMobile() {
    setMode('mobile');
    createSession.mutate(SignatureCaptureChannel.MobileQr);
  }

  const session = createSession.data;

  return (
    <Card className="rounded-xl ring-border [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
      <CardHeader>
        <IdentityStepHeader
          step={2}
          icon={<Signature className="size-5" />}
          title={t('captureTitle')}
          description={t('captureDescription')}
          status={<Badge variant="warning">{t('badges.pending')}</Badge>}
        />
      </CardHeader>

      <CardContent className="flex flex-col gap-4 sm:pl-[5.75rem]">
        {mode === 'idle' && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-lg px-4 font-semibold"
              onClick={handleMobile}
              disabled={createSession.isPending}
            >
              <Smartphone className="size-4" aria-hidden />
              {t('drawOnPhone')}
            </Button>
            <Button
              type="button"
              className="min-h-11 rounded-lg bg-[#3a5895] px-4 font-semibold text-white hover:bg-[#2a407a]"
              onClick={handleDraw}
              disabled={createSession.isPending}
            >
              <PencilLine className="size-4" aria-hidden />
              {t('draw')}
            </Button>
          </div>
        )}

        {mode === 'draw' && session && (
          <SignatureDrawer
            alignActions="end"
            saving={saveSignature.isPending}
            onCancel={() => setMode('idle')}
            onSave={(png) =>
              saveSignature.mutate({ sessionId: session.id, png })
            }
          />
        )}

        {mode === 'mobile' && session && (
          <MobileHandoffPanel
            session={session}
            onDone={() => setMode('idle')}
          />
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Firma ya registrada: se ve y se elimina. Nada más.
 *
 * **Mientras haya una firma guardada, eliminarla es la única acción.** Acá convivía un botón
 * «Dibujar una firma nueva» que abría la captura encima de la firma existente, con un «Conservar
 * mi firma actual» para deshacer. Eran dos maneras de llegar al mismo sitio y obligaban a
 * explicar la diferencia entre reemplazar y eliminar; ahora para registrar otra rúbrica primero
 * se borra la actual, que es lo que ya hacían el INE y el resto de los documentos personales
 * (ver `PersonalDocumentCard`, que oculta su selector de archivo en cuanto el documento existe).
 *
 * Al eliminar, la credencial vuelve a SIGNATURE_PENDING y `SignatureCard` monta de nuevo
 * `SignatureCapture` con sus dos opciones. Por eso no hace falta ningún estado local para
 * "volver a capturar": lo gobierna el estado de la credencial, que es la fuente de verdad.
 */
function RegisteredSignature() {
  const t = useTranslations('identity.signature');
  const tr = useTranslate();
  const { data: user } = useCurrentUser();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteMutation = useDeleteSignatureImage();

  const signature = user?.signature ?? null;

  return (
    <>
      <Card className="rounded-xl ring-border [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
        <CardHeader>
          <IdentityStepHeader
            step={2}
            icon={<BadgeCheck className="size-5" />}
            title={t('registeredTitle')}
            description={signature ? t('stored') : t('noImage')}
            status={<Badge variant="success">{t('badges.registered')}</Badge>}
          />
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-4 sm:pl-[5.75rem]">
          <DocumentFilePreview source={signature?.secureUrl ?? null} label={t('registeredTitle')} emptyMessage={t('noImage')} />
          {signature && (
            <Button type="button" variant="outline" className="min-h-11 self-end rounded-lg px-4 font-semibold" disabled={deleteMutation.isPending} onClick={() => setConfirmingDelete(true)}>
              {t('delete')}
            </Button>
          )}
        </CardContent>
      </Card>

      <DeleteConfirmDialog
        open={confirmingDelete}
        label={tr(SIGNATURE_DOCUMENT.possessiveName)}
        onOpenChange={(open) => !open && setConfirmingDelete(false)}
        onConfirm={() =>
          signature &&
          deleteMutation.mutate(signature.id, {
            onSuccess: () => setConfirmingDelete(false),
          })
        }
        confirming={deleteMutation.isPending}
      />
    </>
  );
}
