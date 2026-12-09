'use client';

import { useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BadgeCheck, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  SignatureCaptureSessionStatus,
  type CreatedSignatureCaptureSession,
} from '@/lib/api/signature-capture';
import {
  useCancelSignatureCaptureSession,
  useSignatureCaptureSession,
} from '@/lib/hooks/useSignatureCapture';

/**
 * El QR con el que la captura continúa en el celular, y el sondeo que espera su resultado.
 *
 * **El QR se dibuja aquí y no lo manda el backend como imagen**, por lo mismo que el de la
 * verificación de identidad (ver `VerificationQrPanel`): la URL son unas decenas de bytes contra
 * los kilobytes de un PNG, el SVG se ve nítido a cualquier densidad de pantalla —un raster
 * escalado lo leen peor las cámaras— y `qrcode.react` no declara dependencias.
 *
 * **El sondeo es la única vía de vuelta.** Quien guarda la firma es el teléfono, contra el
 * backend: esta pantalla no se entera de nada si no pregunta. Se detiene solo al llegar a un
 * estado terminal (ver `useSignatureCaptureSession`).
 */
export default function MobileHandoffPanel({
  session,
  onDone,
}: {
  session: CreatedSignatureCaptureSession;
  onDone: () => void;
}) {
  const { data: status } = useSignatureCaptureSession(session.id);
  const cancelSession = useCancelSignatureCaptureSession();

  const current = status?.status ?? session.status;
  const completed = current === SignatureCaptureSessionStatus.Completed;
  const dead =
    current === SignatureCaptureSessionStatus.Expired ||
    current === SignatureCaptureSessionStatus.Cancelled;

  /**
   * Al confirmarse desde el celular, la tarjeta que envuelve a este panel ya releyó la credencial
   * (lo invalida `useSaveHandwrittenSignature`) y va a cambiar de estado sola. Se cierra el panel
   * para no dejar el QR de una captura ya consumida en pantalla.
   */
  useEffect(() => {
    if (!completed) return;
    const timer = setTimeout(onDone, 1500);
    return () => clearTimeout(timer);
  }, [completed, onDone]);

  if (completed) {
    return (
      <Panel>
        <BadgeCheck
          className="size-7 text-emerald-600 dark:text-emerald-400"
          aria-hidden
        />
        <p className="text-sm font-medium">Firma recibida desde tu celular</p>
      </Panel>
    );
  }

  if (dead) {
    return (
      <Panel>
        <TriangleAlert className="size-7 text-amber-600" aria-hidden />
        <p className="text-sm">
          {current === SignatureCaptureSessionStatus.Expired
            ? 'El código expiró antes de que se completara la firma.'
            : 'La captura se canceló.'}
        </p>
        <Button type="button" variant="outline" className="min-h-11 self-end px-4 font-semibold" onClick={onDone}>
          Volver a intentar
        </Button>
      </Panel>
    );
  }

  if (!session.qrUrl) {
    return (
      <Panel>
        <TriangleAlert className="size-7 text-destructive" aria-hidden />
        <p className="text-sm">
          No se pudo generar el código QR. Inténtalo de nuevo.
        </p>
        <Button type="button" variant="outline" className="min-h-11 self-end px-4 font-semibold" onClick={onDone}>
          Volver
        </Button>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center rounded-xl border border-[#e7e8ea] bg-[#f7f5f2] px-5 py-6 dark:border-border dark:bg-muted/30">
        <div className="flex w-full max-w-sm flex-col items-center gap-4">
          <div className="w-full space-y-1 text-left">
            <h3 className="text-base font-semibold">Continúa en tu celular</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Escanea el código con la cámara de tu celular para dibujar tu firma.
            </p>
          </div>

          <div className="rounded-lg bg-white p-4 ring-1 ring-black/5">
            <QRCodeSVG
              value={session.qrUrl}
              size={168}
              // El código y su fondo se mantienen en blanco y negro para asegurar su lectura.
              bgColor="#ffffff"
              fgColor="#000000"
              aria-label="Código QR para firmar desde tu celular"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-lg px-4 font-semibold"
          onClick={() => {
            // Invalidar el QR al salir evita dejar activa una sesión sin usar.
            cancelSession.mutate(session.id);
            onDone();
          }}
        >
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      {children}
    </div>
  );
}
