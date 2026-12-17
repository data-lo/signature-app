import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';
import { DocumentStatus } from '@/lib/enums/document';

/** Estado general del documento, independiente del estado del participante. */
export default function PendingDocumentNotice({ status = DocumentStatus.PendingSignature }: { status?: DocumentStatus }) {
  const t = useTranslations('documentDetail');
  const message = status === DocumentStatus.Rejected ? t('pendingNotice.rejected')
    : status === DocumentStatus.Cancelled ? t('notices.cancelled')
    : status === DocumentStatus.Expired ? t('pendingNotice.expired')
    : status === DocumentStatus.CancellationPending ? t('pendingNotice.cancellationPending')
    : t('pendingNotice.inProgress');
  return <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>{message}</p></div>;
}
