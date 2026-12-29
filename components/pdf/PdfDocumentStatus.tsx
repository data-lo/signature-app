'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Loader2, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Estado "cargando" de un visor de PDF, con el porcentaje descargado cuando se conoce.
 *
 * Con documentos grandes la descarga puede tardar varios segundos: un porcentaje que avanza
 * distingue "está llegando" de "se quedó colgado", que es lo que un texto fijo no puede decir.
 *
 * @param props.progress - Porcentaje descargado (0–100), o `null` si no se conoce.
 * @returns El mensaje de carga, anunciado a lectores de pantalla.
 *
 * @example
 * ```tsx
 * <PdfLoadingMessage progress={loader.progress} />
 * ```
 */
export function PdfLoadingMessage({ progress }: { progress: number | null }) {
  const t = useTranslations('common.pdf');
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-2 text-sm text-muted-foreground"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {progress === null
        ? t('loading')
        : t('loadingProgress', { progress })}
    </p>
  );
}

export function PdfLoadingPlaceholder() {
  return (
    <div className="flex h-full items-center justify-center bg-muted">
      <PdfLoadingMessage progress={null} />
    </div>
  );
}

/**
 * Estado de error de un visor de PDF, con un botón para volver a intentarlo.
 *
 * Antes el visor sólo decía "Error al cargar el documento." y la única salida era recargar la
 * pantalla entera, perdiendo lo que el usuario llevaba configurado.
 *
 * @param props.onRetry - Vuelve a pedir y parsear el documento.
 * @returns El mensaje de error con su botón de reintento.
 *
 * @example
 * ```tsx
 * <PdfLoadErrorMessage onRetry={loader.retry} />
 * ```
 */
export function PdfLoadErrorMessage({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations('common.pdf');
  return (
    <div
      className="mt-20 flex flex-col items-center gap-3 px-6 text-center"
    >
      <ErrorAlert message={t('loadError')} />
      <Button type="button" variant="secondary" onClick={onRetry}>
        <RotateCw aria-hidden />
        {t('retry')}
      </Button>
    </div>
  );
}
