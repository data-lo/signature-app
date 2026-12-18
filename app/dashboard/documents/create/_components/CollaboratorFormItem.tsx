'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { useWatch, type Control } from 'react-hook-form';
import { FileSearchCorner, GripVertical, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormInput } from '@/components/form/form-input';
import { formatPersonName } from '@/lib/format-person-name';
import {
  COLLABORATOR_EMAIL_FIELD,
  COLLABORATOR_NAME_FIELDS,
  COLLABORATOR_SIGNER_TAX_ID_FIELD,
} from '../_config/collaborator-fields.config';
import {
  normalizeTaxId,
  type CreateDocumentSignaturesFormValues,
} from '../_schemas';
import AddToDirectoryCheckbox from './AddToDirectoryCheckbox';
import type { DragHandleProps } from './SortableCollaboratorItem';

interface CollaboratorFormItemProps {
  index: number;
  control: Control<CreateDocumentSignaturesFormValues>;
  onRemove: () => void;
  /**
   * Es la tarjeta del usuario en sesión, creada por "Incluirme como firmante". Sus datos salen
   * del perfil, no se capturan: se muestran en solo lectura para que se vean (el criterio de la
   * historia es que la tarjeta muestre los datos disponibles) sin sugerir que editarlos acá
   * cambiaría algo — el perfil se edita en su propia pantalla.
   */
  isSelf?: boolean;
  /** Posición secuencial (1-based) — solo se pasa cuando "Requiere firmas en orden" está activo. */
  orderIndex?: number;
  /** Solo se pasa junto con `orderIndex`, cuando el reordenamiento por Drag and Drop está activo. */
  dragHandleProps?: DragHandleProps;
  onLocateSignature?: () => void;
  canLocateSignature?: boolean;
}

/**
 * Un bloque del arreglo unificado `collaborators` (ver historia "Frontend: Carga de Documentos
 * y Configuración de Firmantes") — el mismo componente renderiza SIGNER y WITNESS, mostrando
 * solo los campos que aplican a cada uno:
 *  - SIGNER: nombre/apellido/email siempre; RFC opcional sólo con firma FIEL; la configuración
 *    de 2FA aplica a todo el documento y se decide en la segunda sección.
 *  - WITNESS: nombre/apellido/email siempre, sin nada de firma/2FA/posición ni RFC (historia
 *    "Eliminar campo RFC de la sección de Testigos").
 *
 * Historia "Selección de tipo de firma al crear documentos": el tipo de firma ya no se elige por
 * firmante (era un checkbox acá) sino una sola vez para todo el documento.
 *
 * Los campos se arman desde `_config/collaborator-fields.config.ts` y cada uno resuelve su
 * propio error con `useController` (dentro de `FormInput`), así que este componente ya no
 * recibe ni recorre `formState.errors`.
 */
export default function CollaboratorFormItem({
  index,
  control,
  onRemove,
  isSelf = false,
  orderIndex,
  dragHandleProps,
  onLocateSignature,
  canLocateSignature = false,
}: CollaboratorFormItemProps) {
  const collaboratorType = useWatch({
    control,
    name: `collaborators.${index}.collaboratorType`,
  });
  const source = useWatch({
    control,
    name: `collaborators.${index}.source`,
  });
  const t = useTranslations('documentCreate');
  const tr = useTranslate();
  const collaborator = useWatch({ control, name: `collaborators.${index}` });
  const signatureType = useWatch({ control, name: 'signatureType' });
  const isSigner = collaboratorType === 'SIGNER';
  // Elegido del Directorio con usuario vinculado: su identidad la resuelve el backend desde ese
  // usuario, así que en pantalla se muestra en solo lectura y no lleva "Agregar al
  // directorio" (ya está en él). Ver historia "Enviar colaboradores desde Directorio mediante
  // usuario vinculado al crear un documento".
  const isFromDirectory = source === 'DIRECTORY';
  const isReadOnly = isSelf || isFromDirectory;
  // Editable también en la tarjeta propia y en la del Directorio: ninguna de las dos lo trae.
  const showSignerTaxId = isSigner && signatureType === 'ADVANCED';

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {dragHandleProps && (
            <button
              type="button"
              className="cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
              aria-label={t('participants.dragToReorder')}
              {...dragHandleProps.attributes}
              {...dragHandleProps.listeners}
            >
              <GripVertical className="size-4" />
            </button>
          )}
          {orderIndex !== undefined && (
            <span
              className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
              aria-label={t('participants.position', { position: orderIndex })}
            >
              {orderIndex}
            </span>
          )}
          <span className="text-sm font-semibold text-foreground">
            {isSigner ? t('participants.signer') : t('participants.witness')}
          </span>
          {isSelf && (
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {t('participants.you')}
            </span>
          )}
          {isFromDirectory && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground">
              {t('participants.directory')}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {collaborator?.collaboratorType === 'SIGNER' && onLocateSignature ? (
            <Button
              type="button"
              variant="ghost"
              className={`h-10 gap-1.5 px-2 text-xs ${collaborator.signatures.length ? 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/50' : 'text-amber-800 hover:bg-amber-50 hover:text-amber-900 dark:text-amber-300 dark:hover:bg-amber-950/50'}`}
              onClick={onLocateSignature}
              disabled={!canLocateSignature}
              title={t('participants.locateSignature')}
              aria-label={t('participants.locateSignatureOf', { name: [collaborator.firstName, collaborator.lastName].filter(Boolean).join(' ') || t('signerFallback', { number: index + 1 }), status: collaborator.signatures.length ? t('participants.placedLower') : t('participants.unplacedLower') })}
            >
              <FileSearchCorner aria-hidden="true" className="size-4" />
              {collaborator.signatures.length ? t('participants.placed') : t('participants.unplaced')}
            </Button>
          ) : collaborator?.collaboratorType === 'SIGNER' && (
            <span className={collaborator.signatures.length ? 'rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'}>
              {collaborator.signatures.length ? t('participants.placed') : t('participants.unplaced')}
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 text-muted-foreground hover:text-foreground"
            onClick={onRemove}
            aria-label={isSelf ? t('participants.removeSelf') : t('participants.remove')}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {COLLABORATOR_NAME_FIELDS.map((field) => (
          <FormInput
            key={field.name}
            control={control}
            name={`collaborators.${index}.${field.name}`}
            label={tr(field.label)}
            type={field.type}
            placeholder={field.placeholder && tr(field.placeholder)}
            normalizeOnBlur={formatPersonName}
            disabled={isReadOnly}
          />
        ))}
      </div>

      <FormInput
        control={control}
        name={`collaborators.${index}.${COLLABORATOR_EMAIL_FIELD.name}`}
        label={tr(COLLABORATOR_EMAIL_FIELD.label)}
        type={COLLABORATOR_EMAIL_FIELD.type}
        placeholder={COLLABORATOR_EMAIL_FIELD.placeholder && tr(COLLABORATOR_EMAIL_FIELD.placeholder)}
        disabled={isReadOnly}
      />

      {showSignerTaxId && (
        <FormInput
          control={control}
          name={`collaborators.${index}.${COLLABORATOR_SIGNER_TAX_ID_FIELD.name}`}
          label={tr(COLLABORATOR_SIGNER_TAX_ID_FIELD.label)}
          type={COLLABORATOR_SIGNER_TAX_ID_FIELD.type}
          placeholder={COLLABORATOR_SIGNER_TAX_ID_FIELD.placeholder && tr(COLLABORATOR_SIGNER_TAX_ID_FIELD.placeholder)}
          description={COLLABORATOR_SIGNER_TAX_ID_FIELD.description && tr(COLLABORATOR_SIGNER_TAX_ID_FIELD.description)}
          normalizeOnBlur={normalizeTaxId}
        />
      )}

      {!isReadOnly && (
        <div className="border-t border-border pt-3">
          <AddToDirectoryCheckbox control={control} index={index} />
        </div>
      )}
    </div>
  );
}
