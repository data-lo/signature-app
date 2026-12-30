'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useController, useFieldArray, useWatch, type Control } from 'react-hook-form';
import { BookUser, Plus } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import CollaboratorFormItem from './CollaboratorFormItem';
import CollaboratorRow from './CollaboratorRow';
import DirectoryContactsDialog from './DirectoryContactsDialog';
import SortableCollaboratorItem, { type DragHandleProps } from './SortableCollaboratorItem';
import IncludeMeAsSignerField from './IncludeMeAsSignerField';
import RequiresOrderField from './RequiresOrderField';
import { signerIndexAt } from './signer-colors';
import { resolveSelfSignerSync } from '../_mappers/self-signer.mapper';
import {
  collaboratorFromDirectoryContact,
  emptySigner,
  isSelfSigner,
  type CollaboratorFormValues,
  type CreateDocumentSignaturesFormValues,
} from '../_schemas';

interface CollaboratorsFieldArrayProps {
  control: Control<CreateDocumentSignaturesFormValues>;
  showParticipantOptions?: boolean;
  onEditorOpenChange?: (open: boolean) => void;
}

interface ParticipantEditor {
  participant: CollaboratorFormValues;
  fieldId?: string;
}

export default function CollaboratorsFieldArray({ control, showParticipantOptions = false, onEditorOpenChange }: CollaboratorsFieldArrayProps) {
  const t = useTranslations('documentCreate');
  const { fields, append, remove, move, update } = useFieldArray({ control, name: 'collaborators' });
  const collaborators = useWatch({ control, name: 'collaborators' });
  const requiresOrder = useWatch({ control, name: 'requiresOrder' });
  const signatureType = useWatch({ control, name: 'signatureType' });
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const [editor, setEditor] = useState<ParticipantEditor | null>(null);
  const { field: includeMeAsSigner } = useController({ control, name: 'includeMeAsSigner' });
  const currentUser = useCurrentUser().data;

  useEffect(() => {
    const sync = resolveSelfSignerSync({ includeMeAsSigner: includeMeAsSigner.value, currentUser, collaborators: fields });
    if (sync.action === 'add') append(sync.signer);
    else if (sync.action === 'remove') remove(sync.index);
  }, [includeMeAsSigner.value, currentUser, fields, append, remove]);

  function openEditor(participant: CollaboratorFormValues, fieldId?: string) {
    setEditor({ participant, fieldId });
    onEditorOpenChange?.(true);
  }

  function closeEditor() {
    setEditor(null);
    onEditorOpenChange?.(false);
  }

  function saveParticipant(participant: CollaboratorFormValues) {
    if (editor?.fieldId) {
      const index = fields.findIndex((field) => field.id === editor.fieldId);
      if (index !== -1) update(index, participant);
    } else {
      append(participant);
    }
    closeEditor();
  }

  function handleRemove(index: number) {
    if (isSelfSigner(fields[index])) includeMeAsSigner.onChange(false);
    else remove(index);
  }

  const rows = fields.map((field, index) => ({ id: field.id, index, participant: collaborators[index] ?? field }));
  const signers = rows.filter(({ participant }) => participant.collaboratorType === 'SIGNER');
  const witnesses = rows.filter(({ participant }) => participant.collaboratorType === 'WITNESS');
  const canReorder = requiresOrder === true && signers.length >= 2;
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const oldIndex = fields.findIndex((field) => field.id === active.id);
    const newIndex = fields.findIndex((field) => field.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) move(oldIndex, newIndex);
  }

  function renderRow(row: (typeof rows)[number], orderIndex?: number, dragHandleProps?: DragHandleProps) {
    const { participant, index, id } = row;
    const canEdit = (!isSelfSigner(participant) && participant.source !== 'DIRECTORY') || (signatureType === 'ADVANCED' && participant.collaboratorType === 'SIGNER');
    const signerIndex = participant.collaboratorType === 'SIGNER' ? signerIndexAt(rows.map((item) => item.participant), index) : undefined;
    return <CollaboratorRow key={id} participant={participant} orderIndex={orderIndex} signerIndex={signerIndex} dragHandleProps={dragHandleProps} canEdit={canEdit} actionsDisabled={!!editor} onEdit={() => openEditor(participant, id)} onRemove={() => handleRemove(index)} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" disabled={!!editor} onClick={() => setIsDirectoryOpen(true)}>
            <BookUser aria-hidden />{t('participants.directory')}
          </Button>
          <Button type="button" variant="soft" disabled={!!editor} onClick={() => openEditor(emptySigner())}>
            <Plus aria-hidden="true" />{t('participants.add')}
          </Button>
        </div>
        {showParticipantOptions && <IncludeMeAsSignerField control={control} compact disabled={!!editor} />}
      </div>

      <DirectoryContactsDialog open={isDirectoryOpen} onOpenChange={setIsDirectoryOpen} collaborators={collaborators ?? []} onSelectSigner={(contact) => append(collaboratorFromDirectoryContact(contact, 'SIGNER'))} onSelectWitness={(contact) => append(collaboratorFromDirectoryContact(contact, 'WITNESS'))} />

      {editor && <CollaboratorFormItem key={editor.fieldId ?? 'new'} participant={editor.participant} isNew={!editor.fieldId} signatureType={signatureType} onSave={saveParticipant} onCancel={closeEditor} />}

      <div inert={!!editor} className={editor ? 'flex flex-col gap-6 opacity-50' : 'flex flex-col gap-6'}>
      <section aria-labelledby="signers-heading" className="flex flex-col gap-3">
        <h3 id="signers-heading" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('participants.signersHeading', { count: signers.length })}</h3>
        {signers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
            <p className="text-sm font-semibold text-foreground">{t('participants.emptySignersTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('validation.atLeastOneSigner')}</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border">
          {showParticipantOptions && signers.length >= 2 && <RequiresOrderField control={control} disabled={!!editor} />}
          {canReorder ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={signers.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
              <div className="divide-y divide-border/70">
                {signers.map((row, index) => <SortableCollaboratorItem key={row.id} id={row.id}>{(dragHandleProps) => renderRow(row, index + 1, dragHandleProps)}</SortableCollaboratorItem>)}
              </div>
            </SortableContext>
          </DndContext>
          ) : (
            <div className="divide-y divide-border/70">{signers.map((row) => renderRow(row))}</div>
          )}
          </div>
        )}
      </section>

      {witnesses.length > 0 && (
        <>
          <section aria-labelledby="witnesses-heading" className="flex flex-col gap-3">
            <h3 id="witnesses-heading" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('participants.witnessesHeading', { count: witnesses.length })}</h3>
            <div className="divide-y divide-border/70 rounded-xl border border-border">{witnesses.map((row) => renderRow(row))}</div>
          </section>
        </>
      )}
      </div>
    </div>
  );
}
