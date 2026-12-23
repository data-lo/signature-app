'use client';

import type { MessageKey, Translate } from '@/lib/i18n/global-translator';
import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ErrorAlert } from '@/components/ui/error-alert';
import { TextField } from '@/components/form/text-field';
import { usePermissions } from '@/lib/hooks/usePermissions';

import {
  findSatInvoiceUsage,
  findSatTaxRegime,
  satCatalogDescription,
  type SatCatalog,
} from '../_config/sat-tax-catalogs';
import type { TaxDetails } from '../_interfaces/tax-details.interface';
import { PERSON_TYPE_LABELS } from '../_schemas';
import { useTaxDetails } from '../_hooks/useTaxDetails';
import TaxDetailsForm, { catalogOptionLabel } from './TaxDetailsForm';

/** Texto del error al cargar. Dice qué hacer, no qué falló por dentro. */
export const TAX_DETAILS_LOAD_ERROR_MESSAGE: MessageKey = 'billing.errors.load';

/** Lo que ve quien sólo consulta cuando la cuenta aún no tiene datos fiscales. */
export const TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE: MessageKey =
  'billing.view.emptyReadOnly';

/** Lo que ve quien no tiene `BILLING.READ` (la página ya lo filtra; esto cubre el cambio de cuenta). */
export const TAX_DETAILS_FORBIDDEN_MESSAGE: MessageKey = 'billing.view.forbidden';

/**
 * Rótulo de una clave de catálogo para mostrarla en modo consulta: clave y descripción, o sólo la
 * clave si ya no está en el catálogo de la app.
 *
 * @param code - Clave guardada.
 * @param find - Búsqueda en el catálogo correspondiente.
 * @returns El texto a mostrar.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * describeCatalogCode('601', findSatTaxRegime); // '601 — General de Ley Personas Morales'
 * ```
 */
function describeCatalogCode(
  code: string,
  catalog: SatCatalog,
  find: (code: string) => { description: string } | undefined,
  t: Translate,
): string {
  const entry = find(code);
  return entry
    ? catalogOptionLabel(code, satCatalogDescription(catalog, code, t))
    : code;
}

/**
 * Los datos fiscales en modo consulta: cada uno como campo deshabilitado con su etiqueta, igual
 * que la información de la organización para quien no la puede editar.
 *
 * @param props.taxDetails - Datos guardados.
 * @returns La rejilla de seis campos de sólo lectura.
 *
 * @example
 * ```tsx
 * <TaxDetailsReadOnly taxDetails={taxDetails} />
 * ```
 */
function TaxDetailsReadOnly({ taxDetails }: { taxDetails: TaxDetails }) {
  const t = useTranslations('billing.form');
  const tr = useTranslate();
  const personTypeLabel = PERSON_TYPE_LABELS[taxDetails.personType];
  const fields: { key: string; label: string; value: string }[] = [
    {
      key: 'personType',
      label: t('personType'),
      value: personTypeLabel ? tr(personTypeLabel) : taxDetails.personType,
    },
    {
      key: 'legalName',
      label: t('legalName'),
      value: taxDetails.legalName,
    },
    { key: 'taxId', label: t('taxId'), value: taxDetails.taxId },
    {
      key: 'taxPostalCode',
      label: t('postalCode'),
      value: taxDetails.taxPostalCode,
    },
    {
      key: 'taxRegimeCode',
      label: t('taxRegime'),
      value: describeCatalogCode(
        taxDetails.taxRegimeCode,
        'taxRegimes',
        findSatTaxRegime,
        tr,
      ),
    },
    {
      key: 'invoiceUsageCode',
      label: t('invoiceUsage'),
      value: describeCatalogCode(
        taxDetails.invoiceUsageCode,
        'invoiceUsages',
        findSatInvoiceUsage,
        tr,
      ),
    },
  ];

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {fields.map((field) => (
        <TextField
          key={field.key}
          id={`tax-details-${field.key}`}
          label={field.label}
          value={field.value}
          disabled
        />
      ))}
    </div>
  );
}

/**
 * Pantalla de Facturación: los datos fiscales de la cuenta activa (personal u organización).
 *
 * - Con `BILLING.READ` se consultan (`GET /billing/tax-details`).
 * - Con `BILLING.MANAGE` además se capturan si no existen y se editan si existen
 *   (`TaxDetailsForm`). Sin él, los datos se ven en campos deshabilitados y no hay botón.
 *
 * Los permisos se deciden aquí con `usePermissions`, pero quien autoriza es el backend: la pantalla
 * sólo evita ofrecer lo que el servidor va a rechazar.
 *
 * @returns La tarjeta de datos fiscales, el indicador de carga o el motivo por el que no hay nada.
 *
 * @example
 * ```tsx
 * <TaxDetailsView />
 * ```
 */
export default function TaxDetailsView() {
  const { can } = usePermissions();
  const t = useTranslations('billing.view');
  const tr = useTranslate();
  const canRead = can('BILLING.READ');
  const canManage = can('BILLING.MANAGE');
  const taxDetailsQuery = useTaxDetails({ enabled: canRead });

  if (!canRead) {
    return (
      <p className="text-sm text-muted-foreground">
        {tr(TAX_DETAILS_FORBIDDEN_MESSAGE)}
      </p>
    );
  }

  if (taxDetailsQuery.isPending) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t('loading')}
      </div>
    );
  }

  if (taxDetailsQuery.isError) {
    return <ErrorAlert message={tr(TAX_DETAILS_LOAD_ERROR_MESSAGE)} />;
  }

  const taxDetails = taxDetailsQuery.data;

  return (
    <Card id="tax-details" className="mx-auto w-full max-w-3xl">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>
          {t('description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {canManage ? (
          <TaxDetailsForm taxDetails={taxDetails} />
        ) : taxDetails ? (
          <TaxDetailsReadOnly taxDetails={taxDetails} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {tr(TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
