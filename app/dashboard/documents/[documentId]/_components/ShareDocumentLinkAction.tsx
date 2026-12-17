'use client';

import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { Check, Link2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ShareLinkStatus } from '../_hooks/useShareDocumentLink';

interface ShareDocumentLinkActionProps {
  status: ShareLinkStatus;
  /** Solo llega cuando la copia automática falló, para poder copiarlo a mano. */
  publicUrl: string | null;
  onShare: () => void;
  onDismissFallback: () => void;
  /** Versión secundaria para acompañar la acción principal de firma. */
  compact?: boolean;
  /** Etiqueta y tamaño de la acción situada en el encabezado del expediente. */
  publicLink?: boolean;
}

const LABELS: Record<ShareLinkStatus, MessageKey> = {
  idle: 'documentDetail.share.idle',
  copying: 'documentDetail.share.copying',
  copied: 'documentDetail.share.copied',
  error: 'documentDetail.share.retry',
};

/**
 * Acción de compartir del detalle del documento. Presentacional: no sabe de dónde sale la URL ni
 * cómo se copia — recibe estado y callbacks (ver `useShareDocumentLink`).
 *
 * Cuando la copia automática falla no se pierde el enlace: se muestra en un campo de solo lectura
 * que se selecciona al enfocarlo, que es el respaldo para copiarlo a mano.
 */
export default function ShareDocumentLinkAction({
  status,
  publicUrl,
  onShare,
  onDismissFallback,
  compact = false,
  publicLink = false,
}: ShareDocumentLinkActionProps) {
  const t = useTranslations();
  const label =
    publicLink && (status === 'idle' || status === 'copied') ? t('documentDetail.share.copyPublic') : compact && status === 'idle' ? t('documentDetail.share.copy') : t(LABELS[status]);

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-2">
      <Button
        type="button"
        variant={compact ? 'ghost' : 'outline'}
        className={
          compact
            ? 'w-full text-primary hover:bg-primary/10 hover:text-primary'
            : publicLink ? 'h-11 px-4 font-semibold' : 'w-full'
        }
        disabled={status === 'copying'}
        onClick={onShare}
      >
        {status === 'copying' ? (
          <Loader2 className="size-4 animate-spin" />
        ) : status === 'copied' && !publicLink ? (
          <Check className="size-4" />
        ) : (
          <Link2 className="size-4" />
        )}
        {label}
      </Button>

      {status === 'error' && publicUrl && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          <p>
            {t('documentDetail.share.copyFailed')}
          </p>
          <Input
            readOnly
            value={publicUrl}
            aria-label={t('documentDetail.share.publicLink')}
            onFocus={(event) => event.currentTarget.select()}
            className="bg-background font-mono text-xs"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-end"
            onClick={onDismissFallback}
          >
            {t('common.actions.close')}
          </Button>
        </div>
      )}
    </div>
  );
}
