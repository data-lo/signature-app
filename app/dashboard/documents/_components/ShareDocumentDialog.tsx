'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { buildPublicDocumentUrl } from '@/lib/document-public-url';

interface ShareDocumentDialogProps {
  /** Documento a compartir; `null` mantiene el diálogo cerrado. */
  documentId: string | null;
  fileName?: string;
  onOpenChange: (open: boolean) => void;
}

/**
 * Copia al portapapeles con respaldo para los navegadores/contextos donde `navigator.clipboard` no
 * existe (la Clipboard API solo está disponible en contextos seguros: en HTTP plano —como los
 * despliegues internos por IP— sería `undefined` y la acción "Compartir" no haría nada).
 */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

/**
 * Acción "Compartir" de la tabla de documentos: genera el enlace público del documento
 * (`/public/documents/:id`, la única vista consultable sin sesión), lo muestra y permite copiarlo.
 * No hay llamada al backend: el enlace es determinista a partir del id, y el propio visor público
 * ya decide qué mostrar según el estatus del documento (`GET /document/public/:id`).
 */
export default function ShareDocumentDialog({
  documentId,
  fileName,
  onOpenChange,
}: ShareDocumentDialogProps) {
  const t = useTranslations('documents.shareDialog');
  const tCommon = useTranslations('common.ui');
  const [copied, setCopied] = useState(false);
  const shareUrl = documentId ? buildPublicDocumentUrl(documentId) : '';

  // Al abrir otro documento (o reabrir el mismo) el botón vuelve a "Copiar enlace": si no, el
  // diálogo se abriría mostrando la confirmación de una copia anterior.
  useEffect(() => {
    setCopied(false);
  }, [documentId]);

  const handleCopy = async () => {
    if (await copyText(shareUrl)) {
      setCopied(true);
      toast.success(t('toastCopied'));
      return;
    }

    toast.error(t('copyError'));
  };

  return (
    <Dialog open={!!documentId} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(85vh,42rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border px-5 py-5 sm:px-7">
          <DialogTitle className="text-xl font-semibold">{t('title')}</DialogTitle>
          <DialogDescription>
            {fileName || t('description')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 py-6 sm:px-7">
          <div className="flex flex-col gap-2">
            <label htmlFor="share-document-url" className="text-sm font-medium text-foreground">{t('linkHeading')}</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="share-document-url"
                readOnly
                value={shareUrl}
                aria-label={t('linkLabel')}
                onFocus={(event) => event.currentTarget.select()}
                className="h-11 min-w-0 flex-1 bg-muted/30 px-3 font-mono text-xs"
              />
              <Button onClick={handleCopy} className="shrink-0">
                {copied ? <><Check />{t('copied')}</> : <><Copy />{t('copy')}</>}
              </Button>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
            <Eye className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p><span className="font-medium text-foreground">{t('readOnly')}</span> · {t('readOnlyDescription')}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-7">
          <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-[#304f8c] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-200">
            {t('openPublic')} <ExternalLink className="size-4" aria-hidden="true" />
          </a>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>{tCommon('close')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
