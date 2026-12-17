'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import {
  useController,
  useFieldArray,
  useWatch,
  type Control,
} from 'react-hook-form';
import { BookUser, Plus } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import CollaboratorFormItem from './CollaboratorFormItem';
import DirectoryContactsDialog from './DirectoryContactsDialog';
import SortableCollaboratorItem from './SortableCollaboratorItem';
import IncludeMeAsSignerField from './IncludeMeAsSignerField';
import RequiresOrderField from './RequiresOrderField';
import { resolveSelfSignerSync } from '../_mappers/self-signer.mapper';
import {
  collaboratorFromDirectoryContact,
  countSigners,
  emptySigner,
  emptyWitness,
  isSelfSigner,
  type CreateDocumentSignaturesFormValues,
} from '../_schemas';

interface CollaboratorsFieldArrayProps {
  control: Control<CreateDocumentSignaturesFormValues>;
  showParticipantOptions?: boolean;
  onLocateSignature?: (index: number) => void;
  canLocateSignature?: boolean;
}

/**
 * Escenario 2 de la historia: firmantes y testigos viven en un solo arreglo
 * (`collaborators`), diferenciados por `collaboratorType`. Este componente es dueño del arreglo
 * (alta, baja y reordenamiento); los errores de cada campo los muestra cada campo, y el error
 * general de "agrega al menos un firmante" lo muestra la sección que lo envuelve
 * (`DocumentParticipantsSection`).
 */
export default function CollaboratorsFieldArray({
  control,
  showParticipantOptions = false,
  onLocateSignature,
  canLocateSignature = false,
}: CollaboratorsFieldArrayProps) {
  const t = useTranslations('documentCreate');
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'collaborators',
  });
  const requiresOrder = useWatch({ control, name: 'requiresOrder' });
  // Modal del Directorio: el contacto elegido se agrega como una tarjeta más del arreglo (ver
  // `collaboratorFromDirectoryContact` para cuándo nace como DIRECTORY y cuándo como MANUAL).
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);

  // "Incluirme como firmante" se gobierna desde acá porque este componente es el dueño del
  // arreglo: es el único que puede dar de alta y de baja tarjetas sin desincronizar el
  // `useFieldArray`. El checkbox se lee y se escribe con `useController` (no por props) para que
  // `IncludeMeAsSignerField` siga siendo solo el control visual.
  const { field: includeMeAsSigner } = useController({
    control,
    name: 'includeMeAsSigner',
  });
  const currentUserQuery = useCurrentUser();
  const currentUser = currentUserQuery.data;

  useEffect(() => {
    const sync = resolveSelfSignerSync({
      includeMeAsSigner: includeMeAsSigner.value,
      currentUser,
      collaborators: fields,
    });

    if (sync.action === 'add') append(sync.signer);
    else if (sync.action === 'remove') remove(sync.index);
    // Con `fields` en las dependencias el efecto se reevalúa después de cada alta/baja y vuelve a
    // decidir: la segunda vuelta siempre resuelve 'none', así que no se realimenta.
  }, [includeMeAsSigner.value, currentUser, fields, append, remove]);

  /**
   * Quitar la tarjeta propia con su botón de cerrar también desmarca la opción. Si solo se
   * quitara del arreglo, el efecto de arriba la volvería a agregar en el render siguiente (el
   * checkbox seguiría marcado) y el botón se sentiría roto.
   */
  function handleRemove(index: number) {
    if (isSelfSigner(fields[index])) {
      includeMeAsSigner.onChange(false);
      return;
    }
    remove(index);
  }
  // El orden solo cobra sentido cuando hay al menos dos firmantes. El interruptor está justo
  // junto a esta lista (`DocumentParticipantsSection`) y se puede activar antes, pero los
  // controles de arrastre aparecen hasta entonces.
  const canReorder = requiresOrder === true && countSigners(fields) >= 2;

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = fields.findIndex((field) => field.id === active.id);
    const newIndex = fields.findIndex((field) => field.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      move(oldIndex, newIndex);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="h-9 gap-1.5 px-2 text-xs"
            onClick={() => append(emptySigner())}
          >
            <Plus className="size-4" />
            {t('participants.signer')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 px-2 text-xs"
            onClick={() => append(emptyWitness())}
          >
            <Plus className="size-4" />
            {t('participants.witness')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 px-2 text-xs"
            onClick={() => setIsDirectoryOpen(true)}
          >
            <BookUser className="size-4" />
            {t('participants.directory')}
          </Button>
        </div>
        {showParticipantOptions && <RequiresOrderField control={control} compact />}
      </div>

      {showParticipantOptions && <IncludeMeAsSignerField control={control} />}

      <DirectoryContactsDialog
        open={isDirectoryOpen}
        onOpenChange={setIsDirectoryOpen}
        onSelectSigner={(contact) =>
          append(collaboratorFromDirectoryContact(contact, 'SIGNER'))
        }
        onSelectWitness={(contact) =>
          append(collaboratorFromDirectoryContact(contact, 'WITNESS'))
        }
      />

      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t('validation.atLeastOneSigner')}
        </p>
      )}

      {canReorder ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={fields.map((field) => field.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex flex-col gap-3">
              {fields.map((field, index) => (
                <SortableCollaboratorItem key={field.id} id={field.id}>
                  {(dragHandleProps) => (
                    <CollaboratorFormItem
                      index={index}
                      control={control}
                      onRemove={() => handleRemove(index)}
                      isSelf={isSelfSigner(field)}
                      orderIndex={index + 1}
                      dragHandleProps={dragHandleProps}
                      onLocateSignature={onLocateSignature ? () => onLocateSignature(index) : undefined}
                      canLocateSignature={canLocateSignature}
                    />
                  )}
                </SortableCollaboratorItem>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="flex flex-col gap-3">
          {fields.map((field, index) => (
            <CollaboratorFormItem
              key={field.id}
              index={index}
              control={control}
              onRemove={() => handleRemove(index)}
              isSelf={isSelfSigner(field)}
              onLocateSignature={onLocateSignature ? () => onLocateSignature(index) : undefined}
              canLocateSignature={canLocateSignature}
            />
          ))}
        </div>
      )}
    </div>
  );
}
