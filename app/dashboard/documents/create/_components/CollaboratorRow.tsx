'use client';

import { useTranslations } from 'next-intl';
import { GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isContactCollaborator, isSelfSigner, type CollaboratorFormValues } from '../_schemas';
import CollaboratorAvatar from './CollaboratorAvatar';
import type { DragHandleProps } from './SortableCollaboratorItem';

interface CollaboratorRowProps {
  participant: CollaboratorFormValues;
  orderIndex?: number;
  signerIndex?: number;
  dragHandleProps?: DragHandleProps;
  canEdit: boolean;
  actionsDisabled: boolean;
  onEdit: () => void;
  onRemove: () => void;
}

export default function CollaboratorRow({ participant, orderIndex, signerIndex, dragHandleProps, canEdit, actionsDisabled, onEdit, onRemove }: CollaboratorRowProps) {
  const t = useTranslations('documentCreate.participants');
  const tc = useTranslations('common.actions');
  const isSelf = isSelfSigner(participant);
  const fullName = `${participant.firstName} ${participant.lastName}`.trim() || participant.email || t(participant.collaboratorType === 'SIGNER' ? 'signer' : 'witness');

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-4">
      {dragHandleProps && (
        <Button iconOnly variant="ghost" size="sm" type="button" className="cursor-grab touch-none active:cursor-grabbing" aria-label={t('dragToReorder')} {...dragHandleProps.attributes} {...dragHandleProps.listeners}>
          <GripVertical aria-hidden="true" className="size-4" />
        </Button>
      )}
      {orderIndex !== undefined && <span aria-hidden className="text-sm font-medium text-muted-foreground">{orderIndex}.</span>}
      <CollaboratorAvatar participant={participant} orderIndex={orderIndex} signerIndex={signerIndex} />
      <div className="min-w-0 flex-1 basis-32">
        <div className="flex flex-wrap items-center gap-2">
          <span className="break-words text-sm font-semibold text-foreground">{fullName}</span>
          {isSelf && <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t('you')}</span>}
          {isContactCollaborator(participant) && <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t('contacts')}</span>}
        </div>
        <p className="mt-0.5 break-all text-sm text-muted-foreground">{participant.email}</p>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {canEdit && (
          <Button
            size="sm"
            type="button"
            variant="ghost"
            disabled={actionsDisabled}
            onClick={onEdit}
          >
            {t('edit')}
          </Button>
        )}
        <Button
          size="sm"
          type="button"
          variant="danger-ghost"
          disabled={actionsDisabled}
          onClick={onRemove}
          aria-label={isSelf ? t('removeSelf') : undefined}
          aria-description={fullName}
        >
          {isSelf ? t('removeShort') : tc('delete')}
        </Button>
      </div>
    </div>
  );
}
