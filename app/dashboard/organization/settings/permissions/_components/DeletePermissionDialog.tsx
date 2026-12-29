'use client';

import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { OrganizationPermission } from '@/lib/api/organization-permissions';

interface DeletePermissionDialogProps {
  permission: OrganizationPermission | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (permissionId: string) => void;
  confirming?: boolean;
}

export default function DeletePermissionDialog({
  permission,
  onOpenChange,
  onConfirm,
  confirming,
}: DeletePermissionDialogProps) {
  const t = useTranslations('organization.permissions');
  const tc = useTranslations('common.actions');
  return (
    <Dialog open={permission !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('deleteTitle')}</DialogTitle>
          <DialogDescription>
            {t('deleteDescription', { name: permission?.name ?? '' })}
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
            onClick={() => permission && onConfirm(permission.id)}
          >
            {tc('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
