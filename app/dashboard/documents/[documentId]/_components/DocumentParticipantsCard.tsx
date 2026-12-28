import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import type { DocumentParticipant } from '../_requests';
import { signerColors } from '../../create/_components/signer-colors';
import { Button } from '@/components/ui/button';

const STATUS_LABELS: Record<ParticipantStatus, MessageKey> = {
  [ParticipantStatus.Pending]: 'documentDetail.participantStatus.PENDING',
  [ParticipantStatus.Approved]: 'documentDetail.participantStatus.APPROVED',
  [ParticipantStatus.Signed]: 'documentDetail.participantStatus.SIGNED',
  [ParticipantStatus.Rejected]: 'documentDetail.participantStatus.REJECTED',
  [ParticipantStatus.Notified]: 'documentDetail.participantStatus.NOTIFIED',
};

const STATUS_CLASSES: Record<ParticipantStatus, string> = {
  [ParticipantStatus.Pending]: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
  [ParticipantStatus.Approved]: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  [ParticipantStatus.Signed]: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  [ParticipantStatus.Rejected]: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200',
  [ParticipantStatus.Notified]: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200',
};

interface DocumentParticipantsCardProps {
  participants: DocumentParticipant[];
  signerDetailsIds?: ReadonlySet<string>;
  onSignerDetails?: (participantId: string) => void;
}

/** Quién participa en el documento, con su rol y en qué estatus va cada uno. */
export default function DocumentParticipantsCard({
  participants,
  signerDetailsIds,
  onSignerDetails,
}: DocumentParticipantsCardProps) {
  const t = useTranslations();
  const groups = [
    { role: ParticipantRole.Signer, label: 'documentCreate.participants.signersHeading' },
    { role: ParticipantRole.Witness, label: 'documentCreate.participants.witnessesHeading' },
    { role: ParticipantRole.Reviewer, label: 'documentDetail.participantGroups.reviewers' },
    { role: ParticipantRole.Creator, label: 'documentDetail.participantGroups.creators' },
  ] as const;
  return (
    <section aria-label={t('documentDetail.participants')} className="rounded-xl border bg-card p-5">
      <div className="space-y-5">
        {groups.map(({ role, label }) => {
          const members = participants.filter((participant) => participant.role === role);
          if (!members.length) return null;
          return <section key={role} aria-label={t(label, { count: members.length })}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(label, { count: members.length })}</h2>
            <div className="divide-y divide-border/70">
              {members.map((participant, index) => {
                const names = participant.name.trim().split(/\s+/).filter(Boolean);
                const initials = [names[0], names.length > 1 ? names[names.length - 1] : ''].map((part) => Array.from(part ?? '')[0] ?? '').join('').toLocaleUpperCase('es-MX');
                const hasDetails = role === ParticipantRole.Signer && signerDetailsIds?.has(participant.id) && onSignerDetails;
                return <div key={participant.id} data-slot="participant" className="flex flex-wrap items-center gap-3 py-4">
                  <span aria-hidden="true" style={role === ParticipantRole.Signer ? signerColors(index).surface : undefined} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">{initials}</span>
                  <div className="min-w-0 flex-1 basis-32">
                    <p className="break-words text-sm font-semibold text-foreground">{participant.name}</p>
                    {participant.email && <p className="mt-1 break-all text-sm text-muted-foreground">{participant.email}</p>}
                    {participant.taxId && <p className="mt-0.5 text-xs text-muted-foreground">RFC: {participant.taxId}</p>}
                    {participant.cancellationReason && <p className="mt-1 text-xs text-destructive">{participant.cancellationReason}</p>}
                  </div>
                  {hasDetails && <Button type="button" variant="secondary" size="sm" aria-label={t('documentDetail.completed.signerDetailsLabel', { name: participant.name })} onClick={() => onSignerDetails(participant.id)}>{t('documentDetail.completed.signerDetails')}</Button>}
                  {!(hasDetails && participant.status === ParticipantStatus.Signed) && <span className={`shrink-0 rounded-sm border px-2 py-0.5 text-xs font-medium ${STATUS_CLASSES[participant.status]}`}>{t(STATUS_LABELS[participant.status])}</span>}
                </div>;
              })}
            </div>
          </section>;
        })}
      </div>
    </section>
  );
}
