'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { DirectoryContact } from '../_requests';

interface DeleteDirectoryContactDialogProps {
  /** Contacto a eliminar; `null` mantiene el diálogo cerrado. */
  contact: DirectoryContact | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (contactId: string) => void;
  confirming?: boolean;
}

/**
 * Confirmación previa a eliminar un contacto del Directorio.
 *
 * Se abre con el contacto elegido en la tabla y sólo llama a `onConfirm` tras el clic explícito
 * en "Eliminar"; cerrar o cancelar no toca nada.
 *
 * @param props - Contacto, cierre, confirmación y estado de la mutación.
 * @returns El diálogo de confirmación.
 *
 * @example
 * ```tsx
 * <DeleteDirectoryContactDialog
 *   contact={deletingContact}
 *   onOpenChange={(open) => !open && setDeletingContact(null)}
 *   onConfirm={(contactId) => deleteContact.mutate(contactId)}
 *   confirming={deleteContact.isPending}
 * />
 * ```
 */
export default function DeleteDirectoryContactDialog({
  contact,
  onOpenChange,
  onConfirm,
  confirming = false,
}: DeleteDirectoryContactDialogProps) {
  const t = useTranslations('directory.deleteDialog');
  const tc = useTranslations('common.actions');
  return (
    <Dialog open={contact !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', {
              name: `${contact?.firstName ?? ''} ${contact?.lastName ?? ''}`,
              email: contact?.email ?? '',
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-lg px-5 text-base font-semibold"
            onClick={() => onOpenChange(false)}
            disabled={confirming}
          >
            {tc('cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="h-11 rounded-lg px-5 text-base font-semibold"
            onClick={() => contact && onConfirm(contact.id)}
            disabled={confirming}
          >
            {confirming ? t('deleting') : t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
