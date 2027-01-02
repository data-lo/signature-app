'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { DOCUMENTS_BASE_PATH } from '../../_config/sections';

interface DocumentSentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  requiresApproval: boolean;
}

/** Confirma el envío según la configuración que se usó para crear el documento. */
export default function DocumentSentDialog({
  open,
  onOpenChange,
  documentId,
  requiresApproval,
}: DocumentSentDialogProps) {
  const router = useRouter();
  const t = useTranslations('documentCreate.sent');

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="flex max-h-[min(85vh,42rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <AlertDialogHeader className="border-b border-border px-5 py-5 sm:px-7">
          <AlertDialogTitle className="text-xl font-semibold">{t(requiresApproval ? 'approvalTitle' : 'signatureTitle')}</AlertDialogTitle>
        </AlertDialogHeader>
        <div className="min-h-0 overflow-y-auto px-5 py-6 sm:px-7">
          <AlertDialogDescription>{t(requiresApproval ? 'approvalDescription' : 'signatureDescription')}</AlertDialogDescription>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-7">
          <AlertDialogAction variant="ghost">{t('sendAnother')}</AlertDialogAction>
          <AlertDialogAction onClick={() => router.push(`${DOCUMENTS_BASE_PATH}/${encodeURIComponent(documentId)}`)}>
            {t('goToDocument')}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
