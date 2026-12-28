import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import { nameInitials } from '@/lib/name-initials';
import type { DocumentParticipant } from '../_requests';

const STATUS_LABELS: Record<ParticipantStatus, MessageKey> = {
  [ParticipantStatus.Pending]: 'documentDetail.participantStatus.PENDING',
  [ParticipantStatus.Approved]: 'documentDetail.participantStatus.APPROVED',
  [ParticipantStatus.Signed]: 'documentDetail.participantStatus.SIGNED',
  [ParticipantStatus.Rejected]: 'documentDetail.participantStatus.REJECTED',
  [ParticipantStatus.Notified]: 'documentDetail.participantStatus.NOTIFIED',
};

const ROLE_LABELS: Record<ParticipantRole, MessageKey> = {
  [ParticipantRole.Signer]: 'documentDetail.participantRole.SIGNER',
  [ParticipantRole.Reviewer]: 'documentDetail.participantRole.REVIEWER',
  [ParticipantRole.Witness]: 'documentDetail.participantRole.WITNESS',
  [ParticipantRole.Creator]: 'documentDetail.participantRole.CREATOR',
};

const STATUS_CLASSES: Record<ParticipantStatus, string> = {
  [ParticipantStatus.Signed]: 'text-emerald-600',
  // Aprobado comparte el verde de firmado: los dos significan "este participante ya cumplió".
  [ParticipantStatus.Approved]: 'text-emerald-600',
  [ParticipantStatus.Rejected]: 'text-red-600',
  [ParticipantStatus.Pending]: 'text-amber-600',
  [ParticipantStatus.Notified]: 'text-sky-600',
};

interface DocumentParticipantsCardProps {
  participants: DocumentParticipant[];
  showStatus?: boolean;
  compact?: boolean;
}

/** Quién participa en el documento, con su rol y en qué estatus va cada uno. */
export default function DocumentParticipantsCard({
  participants,
  showStatus = true,
  compact = false,
}: DocumentParticipantsCardProps) {
  const t = useTranslations();
  return (
    <section aria-label={t('documentDetail.participants')}>
      <div className="divide-y divide-border">
        {participants.map((participant) => (
          <div
            key={participant.id}
            data-slot="participant"
            className={`flex items-center gap-3 py-3 ${compact ? "px-0" : "px-4"}`}
          >
            {!compact && <div
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary"
            >
              {nameInitials(participant.name)}
            </div>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {participant.name}
                <span className={compact ? "block text-xs font-normal text-muted-foreground" : "font-normal text-muted-foreground"}>
                  {!compact && ' · '}
                  {t(ROLE_LABELS[participant.role])}
                </span>
              </p>
              {participant.taxId && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  RFC: {participant.taxId}
                </p>
              )}
              {participant.cancellationReason && (
                <p className="mt-1 text-xs text-destructive">
                  {participant.cancellationReason}
                </p>
              )}
            </div>
            {showStatus && <span
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                participant.status === ParticipantStatus.Pending
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                  : `bg-muted ${STATUS_CLASSES[participant.status]}`
              }`}
            >
              {t(STATUS_LABELS[participant.status])}
            </span>}
          </div>
        ))}
      </div>
    </section>
  );
}
