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
import type { OrganizationMember } from '@/lib/api/organization-members';

interface RemoveMemberDialogProps {
  member: OrganizationMember | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (accountId: string) => void;
  confirming?: boolean;
}

export default function RemoveMemberDialog({
  member,
  onOpenChange,
  onConfirm,
  confirming,
}: RemoveMemberDialogProps) {
  const t = useTranslations('members.removeDialog');
  const tc = useTranslations('common.actions');
  return (
    <Dialog open={member !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', { email: member?.email ?? '' })}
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
            loadingText={t('deactivating')}
            type="button"
            variant="danger"
            onClick={() => member && onConfirm(member.accountId)}
          >
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
