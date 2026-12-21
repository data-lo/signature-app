'use client';

import { useTranslations } from 'next-intl';
import { GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isSelfSigner, type CollaboratorFormValues } from '../_schemas';
import CollaboratorAvatar from './CollaboratorAvatar';
import type { DragHandleProps } from './SortableCollaboratorItem';

interface CollaboratorRowProps {
  participant: CollaboratorFormValues;
  orderIndex?: number;
  dragHandleProps?: DragHandleProps;
  canEdit: boolean;
  actionsDisabled: boolean;
  onEdit: () => void;
  onRemove: () => void;
}

export default function CollaboratorRow({ participant, orderIndex, dragHandleProps, canEdit, actionsDisabled, onEdit, onRemove }: CollaboratorRowProps) {
  const t = useTranslations('documentCreate.participants');
  const isSelf = isSelfSigner(participant);
  const fullName = `${participant.firstName} ${participant.lastName}`.trim() || participant.email || t(participant.collaboratorType === 'SIGNER' ? 'signer' : 'witness');

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-4">
      {dragHandleProps && (
        <button type="button" className="cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing" aria-label={t('dragToReorder')} {...dragHandleProps.attributes} {...dragHandleProps.listeners}>
          <GripVertical aria-hidden="true" className="size-4" />
        </button>
      )}
      <CollaboratorAvatar participant={participant} orderIndex={orderIndex} />
      <div className="min-w-0 flex-1 basis-32">
        <div className="flex flex-wrap items-center gap-2">
          <span className="break-words text-sm font-semibold text-foreground">{fullName}</span>
          {isSelf && <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t('you')}</span>}
          {participant.source === 'DIRECTORY' && <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t('directory')}</span>}
        </div>
        <p className="mt-0.5 break-all text-sm text-muted-foreground">{participant.email}</p>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {canEdit && (
          <Button
            type="button"
            variant="ghost"
            className="h-9 rounded-xl px-2.5 text-muted-foreground hover:bg-primary/5 hover:text-primary dark:hover:bg-primary/10"
            disabled={actionsDisabled}
            onClick={onEdit}
          >
            {t('edit')}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          className="h-9 rounded-xl px-2.5 text-muted-foreground hover:bg-destructive/5 hover:text-destructive dark:hover:bg-destructive/10"
          disabled={actionsDisabled}
          onClick={onRemove}
          aria-label={isSelf ? t('removeSelf') : t('delete')}
        >
          {t(isSelf ? 'removeShort' : 'delete')}
        </Button>
      </div>
    </div>
  );
}
