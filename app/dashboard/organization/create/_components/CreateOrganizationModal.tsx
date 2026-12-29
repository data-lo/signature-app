'use client';

import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import CreateOrganizationForm from './CreateOrganizationForm';

export default function CreateOrganizationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('organization.create');
  return (
    <Dialog open={open} onOpenChange={(nextOpen, details) => { if (!nextOpen && details.reason === 'close-press') onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('modalTitle')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        {open && <CreateOrganizationForm onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
