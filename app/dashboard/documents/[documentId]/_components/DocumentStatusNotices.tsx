import { useTranslate } from '@/lib/i18n/use-translate';
import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { DocumentStatus, ParticipantStatus } from '@/lib/enums/document';

const MY_STATUS_MESSAGES: Record<ParticipantStatus, MessageKey> = {
  [ParticipantStatus.Approved]: 'documentDetail.myStatus.APPROVED',
  [ParticipantStatus.Signed]: 'documentDetail.myStatus.SIGNED',
  [ParticipantStatus.Rejected]: 'documentDetail.myStatus.REJECTED',
  [ParticipantStatus.Pending]: 'documentDetail.myStatus.PENDING',
  [ParticipantStatus.Notified]: 'documentDetail.myStatus.NOTIFIED',
};

interface DocumentStatusNoticesProps {
  documentStatus: DocumentStatus;
  /** Estatus del usuario dentro del documento; null si no participa (p. ej. el creador). */
  myStatus: ParticipantStatus | null;
  canSign: boolean;
  canConfirmCancellation: boolean;
}

/** Avisos de solo lectura sobre en qué punto está el documento para este usuario. */
export default function DocumentStatusNotices({
  documentStatus,
  myStatus,
  canSign,
  canConfirmCancellation,
}: DocumentStatusNoticesProps) {
  const t = useTranslations('documentDetail');
  const tr = useTranslate();
  return (
    <>
      {!canSign && myStatus && (
        <p className="text-sm text-muted-foreground">
          {tr(MY_STATUS_MESSAGES[myStatus])}
        </p>
      )}

      {documentStatus === DocumentStatus.CancellationPending &&
        !canConfirmCancellation && (
          <p className="text-sm text-muted-foreground">
            {t('notices.cancellationRequested')}
          </p>
        )}

      {documentStatus === DocumentStatus.Cancelled && (
        <p className="text-sm text-muted-foreground">
          {t('notices.cancelled')}
        </p>
      )}
    </>
  );
}
