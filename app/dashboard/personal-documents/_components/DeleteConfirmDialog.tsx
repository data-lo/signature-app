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

interface DeleteConfirmDialogProps {
  open: boolean;
  label: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  confirming?: boolean;
}

export default function DeleteConfirmDialog({
  open,
  label,
  onOpenChange,
  onConfirm,
  confirming,
}: DeleteConfirmDialogProps) {
  const t = useTranslations('personalDocuments.deleteDialog');
  const tc = useTranslations('common.actions');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title', { label })}</DialogTitle>
          <DialogDescription>
            {t('description')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={confirming}
          >
            {tc('cancel')}
          </Button>
          <Button
            isLoading={confirming}
            loadingText={tc('deleting')}
            type="button"
            variant="danger"
            onClick={onConfirm}
          >
            {tc('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
