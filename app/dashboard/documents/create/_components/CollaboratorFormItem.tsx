'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FormInput } from '@/components/form/form-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { formatPersonName } from '@/lib/format-person-name';
import { useTranslate } from '@/lib/i18n/use-translate';
import {
  COLLABORATOR_EMAIL_FIELD,
  COLLABORATOR_NAME_FIELDS,
  COLLABORATOR_SIGNER_TAX_ID_FIELD,
} from '../_config/collaborator-fields.config';
import {
  collaboratorSchema,
  emptySigner,
  emptyWitness,
  isSelfSigner,
  isValidOptionalTaxId,
  normalizeTaxId,
  type CollaboratorFormValues,
  type DocumentSignatureType,
} from '../_schemas';

interface CollaboratorFormItemProps {
  participant: CollaboratorFormValues;
  isNew: boolean;
  signatureType: DocumentSignatureType | null;
  onSave: (participant: CollaboratorFormValues) => void;
  onCancel: () => void;
}

const PARTICIPANT_INPUT_CLASS = 'h-11 bg-card text-slate-800 placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-400';

/** Editor independiente: los cambios entran en la solicitud únicamente al guardarlos. */
export default function CollaboratorFormItem({
  participant,
  isNew,
  signatureType,
  onSave,
  onCancel,
}: CollaboratorFormItemProps) {
  const t = useTranslations('documentCreate');
  const tr = useTranslate();
  const [restrictTaxId, setRestrictTaxId] = useState(
    participant.collaboratorType === 'SIGNER' && Boolean(participant.signerTaxId?.trim()),
  );
  const schema = collaboratorSchema.superRefine((values, ctx) => {
    if (signatureType === 'ADVANCED' && values.collaboratorType === 'SIGNER' && restrictTaxId) {
      const taxId = normalizeTaxId(values.signerTaxId ?? '');
      if (!taxId || !isValidOptionalTaxId(taxId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['signerTaxId'],
          message: taxId ? 'documentCreate.validation.taxIdFormat' : 'documentCreate.validation.taxIdRequired',
        });
      }
    }
  });
  const form = useForm<CollaboratorFormValues>({
    defaultValues: participant,
    resolver: zodResolver(schema),
    mode: 'onChange',
  });
  const role = useWatch({ control: form.control, name: 'collaboratorType' });
  const isReadOnly = isSelfSigner(participant) || participant.source === 'DIRECTORY';
  const showTaxId = role === 'SIGNER' && signatureType === 'ADVANCED';

  function changeRole(next: CollaboratorFormValues['collaboratorType']) {
    if (role === next) return;
    setRestrictTaxId(false);
    const { firstName, lastName, email, addToDirectory } = form.getValues();
    form.reset({
      ...(next === 'SIGNER' ? emptySigner() : emptyWitness()),
      firstName,
      lastName,
      email,
      addToDirectory,
    });
  }

  function changeTaxIdRestriction(checked: boolean) {
    setRestrictTaxId(checked);
    if (!checked) {
      form.setValue('signerTaxId', '', { shouldDirty: true });
      form.clearErrors('signerTaxId');
    }
  }

  const submit = form.handleSubmit((values) => {
    if (signatureType === 'ADVANCED' && values.collaboratorType === 'SIGNER' && restrictTaxId) {
      onSave({ ...values, signerTaxId: normalizeTaxId(values.signerTaxId ?? '') });
      return;
    }
    onSave(values);
  });

  return (
    <section
      aria-labelledby="participant-editor-title"
      className="@container flex flex-col gap-5 rounded-xl border border-primary/25 bg-primary/[0.035] p-4 sm:p-5 [&_[data-slot=field-label]]:text-slate-700 dark:[&_[data-slot=field-label]]:text-slate-200"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type !== 'checkbox') {
          event.preventDefault();
          void submit();
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="participant-editor-title" className="text-base font-semibold text-[#1b2e66] dark:text-blue-300">
          {t(isNew ? 'participants.newParticipant' : 'participants.editParticipant')}
        </h3>
        {isNew && (
          <div role="group" aria-label={t('participants.role')} className="inline-flex rounded-lg bg-primary/10 p-0.5">
            {(['SIGNER', 'WITNESS'] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant="ghost"
                aria-pressed={role === value}
                onClick={() => changeRole(value)}
                className={cn('h-8 rounded-md px-3 text-sm', role === value ? 'bg-card text-primary shadow-sm hover:bg-card hover:text-primary dark:text-blue-300' : 'text-slate-600 dark:text-slate-300')}
              >
                {t(value === 'SIGNER' ? 'participants.signer' : 'participants.witness')}
              </Button>
            ))}
          </div>
        )}
      </div>

      {role === 'WITNESS' && <p className="-mt-2 text-sm text-slate-600 dark:text-slate-300">{t('participants.witnessDescription')}</p>}
      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2">
        {COLLABORATOR_NAME_FIELDS.map((field) => (
          <FormInput
            key={field.name}
            control={form.control}
            name={field.name}
            label={tr(field.label)}
            placeholder={field.placeholder && tr(field.placeholder)}
            normalizeOnBlur={formatPersonName}
            disabled={isReadOnly}
            autoFocus={field.name === 'firstName' && !isReadOnly}
            className={PARTICIPANT_INPUT_CLASS}
          />
        ))}
      </div>
      <FormInput
        control={form.control}
        name="email"
        label={tr(COLLABORATOR_EMAIL_FIELD.label)}
        type="email"
        placeholder={COLLABORATOR_EMAIL_FIELD.placeholder && tr(COLLABORATOR_EMAIL_FIELD.placeholder)}
        disabled={isReadOnly}
        className={PARTICIPANT_INPUT_CLASS}
      />
      {showTaxId && (
        <div className="flex flex-col gap-4 border-t border-primary/10 pt-4">
          <div className="flex items-start gap-3">
            <Checkbox
              id="restrict-signer-tax-id"
              checked={restrictTaxId}
              onCheckedChange={changeTaxIdRestriction}
              aria-describedby="restrict-signer-tax-id-description"
              className="mt-0.5 size-5"
            />
            <div className="min-w-0 flex-1">
              <Label htmlFor="restrict-signer-tax-id" className="cursor-pointer leading-snug text-slate-700 dark:text-slate-200">{t('fields.restrictTaxId')}</Label>
              <p id="restrict-signer-tax-id-description" className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('fields.taxIdHelp')}</p>
            </div>
          </div>
          {restrictTaxId && (
            <FormInput
              control={form.control}
              name="signerTaxId"
              label={
                <span className="flex w-full flex-wrap items-baseline justify-between gap-1">
                  {tr(COLLABORATOR_SIGNER_TAX_ID_FIELD.label)}
                  <span id="signer-tax-id-length" aria-hidden="true" className="text-xs font-normal text-slate-400">{t('fields.taxIdLength')}</span>
                </span>
              }
              required
              showRequiredIndicator={false}
              aria-describedby="signer-tax-id-length restrict-signer-tax-id-description"
              placeholder={COLLABORATOR_SIGNER_TAX_ID_FIELD.placeholder && tr(COLLABORATOR_SIGNER_TAX_ID_FIELD.placeholder)}
              normalizeOnBlur={normalizeTaxId}
              autoCapitalize="characters"
              spellCheck={false}
              className={PARTICIPANT_INPUT_CLASS}
            />
          )}
        </div>
      )}
      <div className="flex items-center justify-end gap-2 border-t border-primary/10 pt-4">
        <Button
          type="button"
          variant="ghost"
          className={cn('h-9 text-slate-600 dark:text-slate-300', isNew && 'rounded-xl px-4 hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-slate-700/60 dark:hover:text-slate-300')}
          onClick={onCancel}
        >
          {t('participants.cancel')}
        </Button>
        <Button type="button" className="h-9 rounded-lg px-4" disabled={form.formState.isSubmitting} onClick={() => void submit()}>{t(isNew ? 'participants.add' : 'participants.save')}</Button>
      </div>
    </section>
  );
}
