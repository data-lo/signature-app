'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { isSelfSigner, type CollaboratorFormValues } from '../_schemas';
import { signerColors } from './signer-colors';

export default function CollaboratorAvatar({
  participant,
  orderIndex,
  signerIndex,
}: {
  participant: CollaboratorFormValues;
  orderIndex?: number;
  signerIndex?: number;
}) {
  const t = useTranslations('documentCreate.participants');
  const initials = [participant.firstName, participant.lastName]
    .map((name) => Array.from(name.trim())[0] ?? '')
    .join('')
    .toLocaleUpperCase('es-MX');

  return (
    <span
      aria-label={orderIndex === undefined ? undefined : t('position', { position: orderIndex })}
      aria-hidden={orderIndex === undefined || undefined}
      style={signerIndex === undefined ? undefined : signerColors(signerIndex).surface}
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-medium',
        orderIndex !== undefined || participant.collaboratorType === 'WITNESS'
          ? 'bg-muted text-muted-foreground'
          : isSelfSigner(participant)
            ? 'bg-primary/10 text-primary'
            : 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
      )}
    >
      {initials}
    </span>
  );
}
