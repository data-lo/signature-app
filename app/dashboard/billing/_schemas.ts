import { translate, type MessageKey, type Translate } from '@/lib/i18n/global-translator';
import { z } from 'zod';

import {
  findSatInvoiceUsage,
  findSatTaxRegime,
} from './_config/sat-tax-catalogs';
import type {
  TaxDetails,
  TaxDetailsPayload,
  TaxPersonType,
} from './_interfaces/tax-details.interface';

/** Rótulo de cada tipo de persona: la API recibe la clave, la pantalla muestra esto. */
export const PERSON_TYPE_LABELS = {
  NATURAL_PERSON: 'billing.personTypes.NATURAL_PERSON',
  LEGAL_PERSON: 'billing.personTypes.LEGAL_PERSON',
} as const satisfies Record<TaxPersonType, MessageKey>;

/** Largo máximo del nombre legal: el del receptor en CFDI 4.0 (igual que el backend). */
export const LEGAL_NAME_MAX_LENGTH = 254;

/** RFC de persona física: cuatro letras, fecha AAMMDD y homoclave. */
const NATURAL_PERSON_TAX_ID_PATTERN = /^[A-ZÑ&]{4}\d{6}[A-Z\d]{3}$/;

/** RFC de persona moral: tres letras, fecha AAMMDD y homoclave. */
const LEGAL_PERSON_TAX_ID_PATTERN = /^[A-ZÑ&]{3}\d{6}[A-Z\d]{3}$/;

/** Código postal: exactamente cinco dígitos. */
const POSTAL_CODE_PATTERN = /^\d{5}$/;

/**
 * RFC genéricos del SAT. El backend los rechaza: una factura a público en general no lleva datos
 * del cliente, así que no tiene sentido capturarlos aquí.
 */
const GENERIC_TAX_IDS = ['XAXX010101000', 'XEXX010101000'];

/**
 * Deja un RFC en su forma comparable: sin espacios y en mayúsculas.
 *
 * @param value - RFC tal como se escribió.
 * @returns El RFC normalizado.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * normalizeTaxId(' acm 800101 ab1 '); // 'ACM800101AB1'
 * ```
 */
export function normalizeTaxId(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}

/**
 * Indica si los seis dígitos AAMMDD de un RFC forman una fecha que existe en 19AA o en 20AA.
 *
 * @param yymmdd - Los seis dígitos de la fecha.
 * @returns `true` si la fecha existe en alguno de los dos siglos.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * isValidTaxIdDate('801332'); // false
 * ```
 */
export function isValidTaxIdDate(yymmdd: string): boolean {
  const year = Number(yymmdd.slice(0, 2));
  const month = Number(yymmdd.slice(2, 4));
  const day = Number(yymmdd.slice(4, 6));

  return [1900, 2000].some((century) => {
    const date = new Date(Date.UTC(century + year, month - 1, day));
    return (
      date.getUTCFullYear() === century + year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  });
}

/**
 * Busca el problema de formato de un RFC para el tipo de persona elegido. Sólo revisa la forma:
 * no confirma que el RFC esté inscrito ni vigente ante el SAT.
 *
 * @param taxId - RFC ya normalizado.
 * @param personType - Tipo de persona elegido.
 * @returns El mensaje del problema, o `null` si el formato es correcto.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * findTaxIdIssue('ACM800101AB1', 'NATURAL_PERSON');
 * // 'El RFC de una persona física tiene 13 caracteres: 4 letras, la fecha (AAMMDD) y la homoclave.'
 * ```
 */
export function findTaxIdIssue(
  taxId: string,
  personType: TaxPersonType,
  t: Translate = translate,
): string | null {
  if (GENERIC_TAX_IDS.includes(taxId)) {
    return t('billing.validation.genericTaxId');
  }
  const isNatural = personType === 'NATURAL_PERSON';
  const pattern = isNatural
    ? NATURAL_PERSON_TAX_ID_PATTERN
    : LEGAL_PERSON_TAX_ID_PATTERN;
  if (!pattern.test(taxId)) {
    return isNatural
      ? t('billing.validation.naturalTaxIdFormat')
      : t('billing.validation.legalTaxIdFormat');
  }
  const dateStart = isNatural ? 4 : 3;
  if (!isValidTaxIdDate(taxId.slice(dateStart, dateStart + 6))) {
    return t('billing.validation.taxIdDate');
  }
  return null;
}

/**
 * Esquema del formulario de datos fiscales.
 *
 * Los valores son texto (un selector sin elegir es `''`), en `camelCase` como la API. Cada campo
 * revisa su presencia; las reglas que cruzan campos —RFC contra tipo de persona, régimen contra
 * tipo de persona, uso contra los dos— van en el `superRefine` y marcan el campo que hay que
 * corregir. El backend repite todas estas reglas y es quien decide.
 */
export const taxDetailsSchema = z
  .object({
    personType: z.string().min(1, { message: 'billing.validation.personTypeRequired' }),
    legalName: z
      .string()
      .trim()
      .min(1, { message: 'billing.validation.legalNameRequired' })
      .max(LEGAL_NAME_MAX_LENGTH, {
        message: 'billing.validation.legalNameTooLong',
      }),
    taxId: z.string().trim().min(1, { message: 'billing.validation.taxIdRequired' }),
    invoiceUsageCode: z.string().min(1, { message: 'billing.validation.invoiceUsageRequired' }),
    taxRegimeCode: z.string().min(1, { message: 'billing.validation.taxRegimeRequired' }),
    taxPostalCode: z
      .string()
      .trim()
      .min(1, { message: 'billing.validation.postalCodeRequired' })
      .regex(POSTAL_CODE_PATTERN, {
        message: 'billing.validation.postalCodeFormat',
      }),
  })
  .superRefine((values, context) => {
    const personType = values.personType as TaxPersonType;
    if (!(personType in PERSON_TYPE_LABELS)) {
      return;
    }
    // Los mensajes con datos se traducen al validar (en el navegador), no al cargar el módulo.
    const person = { personType };

    if (values.taxId.trim()) {
      const issue = findTaxIdIssue(normalizeTaxId(values.taxId), personType);
      if (issue) {
        context.addIssue({ code: 'custom', path: ['taxId'], message: issue });
      }
    }

    const regime = values.taxRegimeCode
      ? findSatTaxRegime(values.taxRegimeCode)
      : undefined;
    if (values.taxRegimeCode && !regime) {
      context.addIssue({
        code: 'custom',
        path: ['taxRegimeCode'],
        message: 'billing.validation.taxRegimeNotInCatalog',
      });
    } else if (regime && !regime.personTypes.includes(personType)) {
      context.addIssue({
        code: 'custom',
        path: ['taxRegimeCode'],
        message: translate('billing.validation.taxRegimeNotForPerson', person),
      });
    }

    if (!values.invoiceUsageCode) {
      return;
    }
    const usage = findSatInvoiceUsage(values.invoiceUsageCode);
    if (!usage) {
      context.addIssue({
        code: 'custom',
        path: ['invoiceUsageCode'],
        message: 'billing.validation.invoiceUsageNotInCatalog',
      });
    } else if (!usage.personTypes.includes(personType)) {
      context.addIssue({
        code: 'custom',
        path: ['invoiceUsageCode'],
        message: translate('billing.validation.invoiceUsageNotForPerson', person),
      });
    } else if (regime && !usage.taxRegimeCodes.includes(regime.code)) {
      context.addIssue({
        code: 'custom',
        path: ['invoiceUsageCode'],
        message: translate('billing.validation.invoiceUsageNotForRegime', {
          regime: regime.code,
        }),
      });
    }
  });

/** Valores del formulario: todos texto, `''` = sin capturar. */
export type TaxDetailsFormValues = z.infer<typeof taxDetailsSchema>;

/** Nombre de un campo del formulario. */
export type TaxDetailsField = keyof TaxDetailsFormValues;

/** Formulario vacío, para cuando la cuenta aún no tiene datos fiscales. */
export const EMPTY_TAX_DETAILS_FORM: TaxDetailsFormValues = {
  personType: '',
  legalName: '',
  taxId: '',
  invoiceUsageCode: '',
  taxRegimeCode: '',
  taxPostalCode: '',
};

/**
 * Valores del formulario a partir de los datos guardados; vacío si no hay.
 *
 * @param taxDetails - Datos fiscales de la cuenta, o `null` si no existen.
 * @returns Los valores iniciales del formulario.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * toTaxDetailsFormValues(null); // EMPTY_TAX_DETAILS_FORM
 * ```
 */
export function toTaxDetailsFormValues(
  taxDetails: TaxDetails | null,
): TaxDetailsFormValues {
  if (!taxDetails) {
    return EMPTY_TAX_DETAILS_FORM;
  }
  return {
    personType: taxDetails.personType,
    legalName: taxDetails.legalName,
    taxId: taxDetails.taxId,
    invoiceUsageCode: taxDetails.invoiceUsageCode,
    taxRegimeCode: taxDetails.taxRegimeCode,
    taxPostalCode: taxDetails.taxPostalCode,
  };
}

/**
 * Cuerpo para `POST`/`PUT /billing/tax-details`: los seis campos, con el nombre recortado y el RFC
 * sin espacios y en mayúsculas.
 *
 * @param values - Valores ya validados por `taxDetailsSchema`.
 * @returns El cuerpo completo en `camelCase`.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * toTaxDetailsPayload({ ...values, taxId: ' acm800101ab1 ' }).taxId; // 'ACM800101AB1'
 * ```
 */
export function toTaxDetailsPayload(
  values: TaxDetailsFormValues,
): TaxDetailsPayload {
  return {
    personType: values.personType as TaxPersonType,
    legalName: values.legalName.trim(),
    taxId: normalizeTaxId(values.taxId),
    invoiceUsageCode: values.invoiceUsageCode,
    taxRegimeCode: values.taxRegimeCode,
    taxPostalCode: values.taxPostalCode.trim(),
  };
}
