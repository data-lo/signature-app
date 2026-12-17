'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface SignatureRequiredDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Aviso de firma simple sin configurar. Se puede cerrar y no vuelve a abrirse: el acceso a la
 * configuración también vive en `DocumentSignaturePanel`, fuera del bloque inerte, para que la
 * pantalla nunca quede sin salida.
 */
export default function SignatureRequiredDialog({
  open,
  onOpenChange,
}: SignatureRequiredDialogProps) {
  const t = useTranslations('documentDetail');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('signatureRequired.title')}</DialogTitle>
          <DialogDescription>
            {t('signatureNotConfigured')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/personal-documents/identity" />}
          >
            {t('signatureRequired.action')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
