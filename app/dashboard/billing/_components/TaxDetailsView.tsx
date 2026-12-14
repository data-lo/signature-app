'use client';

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
} from '../_config/sat-tax-catalogs';
import type { TaxDetails } from '../_interfaces/tax-details.interface';
import { PERSON_TYPE_LABELS } from '../_schemas';
import { useTaxDetails } from '../_hooks/useTaxDetails';
import TaxDetailsForm, { catalogOptionLabel } from './TaxDetailsForm';

/** Texto del error al cargar. Dice qué hacer, no qué falló por dentro. */
export const TAX_DETAILS_LOAD_ERROR_MESSAGE =
  'No pudimos cargar los datos fiscales. Vuelve a intentarlo en un momento.';

/** Lo que ve quien sólo consulta cuando la cuenta aún no tiene datos fiscales. */
export const TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE =
  'Esta cuenta todavía no tiene datos fiscales registrados. Pide a quien administra la facturación que los capture.';

/** Lo que ve quien no tiene `BILLING.READ` (la página ya lo filtra; esto cubre el cambio de cuenta). */
export const TAX_DETAILS_FORBIDDEN_MESSAGE =
  'No tienes permisos para consultar los datos fiscales de esta cuenta.';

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
  find: (code: string) => { description: string } | undefined,
): string {
  const entry = find(code);
  return entry ? catalogOptionLabel(code, entry.description) : code;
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
  const fields: { key: string; label: string; value: string }[] = [
    {
      key: 'personType',
      label: 'Tipo de persona',
      value: PERSON_TYPE_LABELS[taxDetails.personType] ?? taxDetails.personType,
    },
    {
      key: 'legalName',
      label: 'Razón social / Nombre legal',
      value: taxDetails.legalName,
    },
    { key: 'taxId', label: 'RFC', value: taxDetails.taxId },
    {
      key: 'taxPostalCode',
      label: 'Código postal fiscal',
      value: taxDetails.taxPostalCode,
    },
    {
      key: 'taxRegimeCode',
      label: 'Régimen fiscal',
      value: describeCatalogCode(taxDetails.taxRegimeCode, findSatTaxRegime),
    },
    {
      key: 'invoiceUsageCode',
      label: 'Uso de CFDI',
      value: describeCatalogCode(
        taxDetails.invoiceUsageCode,
        findSatInvoiceUsage,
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
  const canRead = can('BILLING.READ');
  const canManage = can('BILLING.MANAGE');
  const taxDetailsQuery = useTaxDetails({ enabled: canRead });

  if (!canRead) {
    return (
      <p className="text-sm text-muted-foreground">
        {TAX_DETAILS_FORBIDDEN_MESSAGE}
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
        Cargando los datos fiscales...
      </div>
    );
  }

  if (taxDetailsQuery.isError) {
    return <ErrorAlert message={TAX_DETAILS_LOAD_ERROR_MESSAGE} />;
  }

  const taxDetails = taxDetailsQuery.data;

  return (
    <Card id="tax-details" className="w-full max-w-3xl">
      <CardHeader>
        <CardTitle>Datos fiscales</CardTitle>
        <CardDescription>
          Con estos datos emitimos las facturas de esta cuenta. Todos los campos
          son obligatorios.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {canManage ? (
          <TaxDetailsForm taxDetails={taxDetails} />
        ) : taxDetails ? (
          <TaxDetailsReadOnly taxDetails={taxDetails} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {TAX_DETAILS_EMPTY_READ_ONLY_MESSAGE}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
