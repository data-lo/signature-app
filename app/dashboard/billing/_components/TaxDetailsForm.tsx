'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { FieldGroup } from '@/components/ui/field';
import { Form } from '@/components/form/form';
import { FormSelect } from '@/components/form/form-select';
import { TextField } from '@/components/form/text-field';

import {
  regimesForPersonType,
  satCatalogDescription,
  usagesFor,
} from '../_config/sat-tax-catalogs';
import type { TaxDetails } from '../_interfaces/tax-details.interface';
import {
  normalizeTaxId,
  PERSON_TYPE_LABELS,
  taxDetailsSchema,
  toTaxDetailsFormValues,
  toTaxDetailsPayload,
  type TaxDetailsField,
  type TaxDetailsFormValues,
} from '../_schemas';
import { useSaveTaxDetails } from '../_hooks/useSaveTaxDetails';
import { taxDetailsQueryKey } from '../_hooks/useTaxDetails';
import { resolveTaxDetailsSaveError } from '../_utils/tax-details-error';
import { useAuthStore } from '@/lib/store/useAuthStore';

/** Opciones del selector de tipo de persona: la clave viaja a la API, el rótulo se ve. */
export const PERSON_TYPE_OPTIONS = (
  Object.keys(PERSON_TYPE_LABELS) as (keyof typeof PERSON_TYPE_LABELS)[]
).map((value) => ({ value, label: PERSON_TYPE_LABELS[value] }));

/**
 * Rótulo de una opción de catálogo: la clave y su descripción.
 *
 * @param code - Clave del SAT.
 * @param description - Descripción del SAT.
 * @returns El texto de la opción.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * catalogOptionLabel('G03', 'Gastos en general'); // 'G03 — Gastos en general'
 * ```
 */
export function catalogOptionLabel(code: string, description: string): string {
  return `${code} — ${description}`;
}

interface TaxDetailsFormProps {
  /** Datos guardados, o `null` si la cuenta aún no los tiene (el formulario crea). */
  taxDetails: TaxDetails | null;
}

/**
 * Formulario de datos fiscales para quien tiene `BILLING.MANAGE`: captura los datos si no existen
 * (`POST`) y los reemplaza completos si ya existen (`PUT`).
 *
 * Régimen y uso de CFDI son selectores con clave y descripción, filtrados por lo ya elegido: el
 * régimen por tipo de persona, y el uso por tipo de persona y régimen. Si al cambiar el tipo de
 * persona o el régimen lo elegido deja de aplicar, se limpia en vez de dejar una combinación que
 * el backend va a rechazar.
 *
 * El esquema (`taxDetailsSchema`) valida al enviar; los errores del backend se pintan junto al
 * campo que mencionan y lo demás en un aviso general. Un 409 o 404 (otro miembro creó o borró los
 * datos mientras tanto) recarga la consulta para que la pantalla quede en el estado real.
 *
 * @param props.taxDetails - Datos guardados, o `null`.
 * @returns El formulario con los seis campos y el botón de guardar.
 *
 * @example
 * ```tsx
 * <TaxDetailsForm taxDetails={taxDetailsQuery.data} />
 * ```
 */
export default function TaxDetailsForm({ taxDetails }: TaxDetailsFormProps) {
  const exists = Boolean(taxDetails);
  const saveMutation = useSaveTaxDetails(exists);
  const queryClient = useQueryClient();
  const activeAccountId = useAuthStore((state) => state.activeAccount?.id);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const t = useTranslations('billing.form');
  const tr = useTranslate();
  const personTypeOptions = PERSON_TYPE_OPTIONS.map((option) => ({
    value: option.value,
    label: tr(option.label),
  }));
  const choosePersonTypeFirst = t('choosePersonTypeFirst');

  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<TaxDetailsFormValues>({
    resolver: zodResolver(taxDetailsSchema),
    values: toTaxDetailsFormValues(taxDetails),
  });

  const personType = useWatch({ control, name: 'personType' }) as
    keyof typeof PERSON_TYPE_LABELS | '';
  const taxRegimeCode = useWatch({ control, name: 'taxRegimeCode' });

  const regimeOptions = regimesForPersonType(personType).map((regime) => ({
    value: regime.code,
    label: catalogOptionLabel(
      regime.code,
      satCatalogDescription('taxRegimes', regime.code, tr),
    ),
  }));
  const usageOptions = usagesFor(personType, taxRegimeCode).map((usage) => ({
    value: usage.code,
    label: catalogOptionLabel(
      usage.code,
      satCatalogDescription('invoiceUsages', usage.code, tr),
    ),
  }));

  // Limpia lo que deja de aplicar al cambiar el tipo de persona o el régimen.
  useEffect(() => {
    const current = getValues();
    if (
      current.taxRegimeCode &&
      !regimesForPersonType(personType).some(
        (regime) => regime.code === current.taxRegimeCode,
      )
    ) {
      setValue('taxRegimeCode', '', { shouldDirty: true });
    }
  }, [personType, getValues, setValue]);

  useEffect(() => {
    const current = getValues();
    if (
      current.invoiceUsageCode &&
      !usagesFor(personType, taxRegimeCode).some(
        (usage) => usage.code === current.invoiceUsageCode,
      )
    ) {
      setValue('invoiceUsageCode', '', { shouldDirty: true });
    }
  }, [personType, taxRegimeCode, getValues, setValue]);

  const saving = saveMutation.isPending;

  function onSubmit(values: TaxDetailsFormValues) {
    if (saving) return;
    setGeneralError(null);

    saveMutation.mutate(toTaxDetailsPayload(values), {
      onError: (error) => {
        const resolved = resolveTaxDetailsSaveError(error);
        for (const [field, message] of Object.entries(resolved.fieldErrors)) {
          setError(field as TaxDetailsField, { type: 'server', message });
        }
        setGeneralError(resolved.message);
        if (resolved.status === 409 || resolved.status === 404) {
          void queryClient.invalidateQueries({
            queryKey: taxDetailsQueryKey(activeAccountId),
          });
        }
      },
    });
  }

  const taxIdField = register('taxId');

  return (
    <Form onSubmit={handleSubmit(onSubmit)} aria-busy={saving}>
      <FieldGroup>
        <div className="grid gap-5 md:grid-cols-2">
          <FormSelect
            control={control}
            name="personType"
            id="tax-details-personType"
            label={t('personType')}
            required
            options={personTypeOptions}
            placeholder={t('personTypePlaceholder')}
            disabled={saving}
          />
          <TextField
            id="tax-details-legalName"
            label={t('legalName')}
            required
            placeholder="ACME SA DE CV"
            description={t('legalNameDescription')}
            error={errors.legalName}
            readOnly={saving}
            maxLength={254}
            {...register('legalName')}
          />
          <TextField
            id="tax-details-taxId"
            label={t('taxId')}
            required
            placeholder={
              personType === 'NATURAL_PERSON' ? 'LOPA800101AB1' : 'ACM800101AB1'
            }
            description={t('taxIdDescription')}
            error={errors.taxId}
            readOnly={saving}
            autoCapitalize="characters"
            maxLength={16}
            {...taxIdField}
            onBlur={(event) => {
              const normalized = normalizeTaxId(event.target.value);
              if (normalized !== event.target.value) {
                setValue('taxId', normalized, { shouldDirty: true });
              }
              void taxIdField.onBlur(event);
            }}
          />
          <TextField
            id="tax-details-taxPostalCode"
            label={t('postalCode')}
            required
            placeholder="06600"
            inputMode="numeric"
            maxLength={5}
            error={errors.taxPostalCode}
            readOnly={saving}
            {...register('taxPostalCode')}
          />
          <FormSelect
            control={control}
            name="taxRegimeCode"
            id="tax-details-taxRegimeCode"
            label={t('taxRegime')}
            required
            options={regimeOptions}
            placeholder={t('taxRegimePlaceholder')}
            description={personType ? undefined : choosePersonTypeFirst}
            disabled={saving || !personType}
          />
          <FormSelect
            control={control}
            name="invoiceUsageCode"
            id="tax-details-invoiceUsageCode"
            label={t('invoiceUsage')}
            required
            options={usageOptions}
            placeholder={t('invoiceUsagePlaceholder')}
            description={
              personType
                ? t('invoiceUsageDescription')
                : choosePersonTypeFirst
            }
            disabled={saving || !personType}
          />
        </div>

        {generalError && <ErrorAlert message={generalError} />}

        <div>
          <Button
            type="submit"
            size="sm"
            disabled={saving || (exists && !isDirty)}
          >
            {saving
              ? t('saving')
              : exists
                ? t('saveChanges')
                : t('save')}
          </Button>
        </div>
      </FieldGroup>
    </Form>
  );
}
