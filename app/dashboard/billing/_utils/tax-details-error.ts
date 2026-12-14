import { isAxiosError } from 'axios';

import type { TaxDetailsField } from '../_schemas';

/** Error genérico al guardar, cuando el backend no da un motivo que se pueda mostrar. */
export const TAX_DETAILS_SAVE_ERROR_MESSAGE =
  'No pudimos guardar tus datos fiscales. Intenta de nuevo en un momento.';

/** Mensaje cuando un `POST` choca con datos que ya existían (otro miembro los capturó). */
export const TAX_DETAILS_CONFLICT_MESSAGE =
  'Esta cuenta ya tiene datos fiscales registrados. Recargamos la información para que puedas editarla.';

/** Mensaje cuando un `PUT` ya no encuentra los datos (se borraron entre la carga y el guardado). */
export const TAX_DETAILS_GONE_MESSAGE =
  'Los datos fiscales de esta cuenta ya no existen. Recargamos la pantalla para que puedas capturarlos.';

/** Mensaje cuando el backend responde 403 al guardar. */
export const TAX_DETAILS_FORBIDDEN_MESSAGE =
  'No tienes permiso para modificar los datos fiscales de esta cuenta.';

/**
 * Qué campo menciona cada mensaje del backend. Se revisan en orden: "uso de CFDI … régimen fiscal
 * 605" habla del uso, así que el uso va antes que el régimen.
 */
const FIELD_KEYWORDS: [RegExp, TaxDetailsField][] = [
  [/uso de cfdi/i, 'invoiceUsageCode'],
  [/régimen fiscal/i, 'taxRegimeCode'],
  [/\brfc\b/i, 'taxId'],
  [/código postal/i, 'taxPostalCode'],
  [/razón social|nombre/i, 'legalName'],
  [/tipo de persona/i, 'personType'],
];

/** Errores del backend repartidos entre los campos del formulario y un mensaje general. */
export interface TaxDetailsSaveError {
  /** HTTP status de la respuesta, o `null` si no hubo respuesta. */
  status: number | null;
  /** Mensaje por campo, para mostrarlo junto a él. */
  fieldErrors: Partial<Record<TaxDetailsField, string>>;
  /** Mensaje para el aviso general: el motivo que no se pudo ligar a un campo, o el genérico. */
  message: string;
}

/**
 * Lee el `message` del cuerpo de error: el backend manda un texto (validación de dominio) o un
 * arreglo de textos (validación del DTO).
 *
 * @param error - Error de la petición.
 * @returns Los mensajes, vacío si no hay ninguno legible.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * readBackendMessages(error); // ['El RFC es obligatorio']
 * ```
 */
function readBackendMessages(error: unknown): string[] {
  if (!isAxiosError(error)) {
    return [];
  }
  const message = (error.response?.data as { message?: unknown } | undefined)
    ?.message;
  if (typeof message === 'string') {
    return [message];
  }
  if (Array.isArray(message)) {
    return message.filter((item): item is string => typeof item === 'string');
  }
  return [];
}

/**
 * Traduce el error de guardar a lo que la pantalla muestra.
 *
 * En un 400 cada mensaje del backend se liga al campo que menciona, para pintarlo junto a él; lo
 * que no mencione ningún campo queda como mensaje general. 403, 404 y 409 tienen su propio texto,
 * porque el del backend habla de endpoints y no de lo que el usuario puede hacer.
 *
 * @param error - Error de `POST`/`PUT /billing/tax-details`.
 * @returns Status, errores por campo y mensaje general.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * resolveTaxDetailsSaveError(error).fieldErrors.taxId; // 'La fecha contenida en el RFC no es válida.'
 * ```
 */
export function resolveTaxDetailsSaveError(
  error: unknown,
): TaxDetailsSaveError {
  const status = isAxiosError(error) ? (error.response?.status ?? null) : null;

  if (status === 409) {
    return { status, fieldErrors: {}, message: TAX_DETAILS_CONFLICT_MESSAGE };
  }
  if (status === 404) {
    return { status, fieldErrors: {}, message: TAX_DETAILS_GONE_MESSAGE };
  }
  if (status === 403) {
    return { status, fieldErrors: {}, message: TAX_DETAILS_FORBIDDEN_MESSAGE };
  }

  const messages = readBackendMessages(error);
  if (status !== 400 || messages.length === 0) {
    return {
      status,
      fieldErrors: {},
      message: TAX_DETAILS_SAVE_ERROR_MESSAGE,
    };
  }

  const fieldErrors: Partial<Record<TaxDetailsField, string>> = {};
  const unmatched: string[] = [];
  for (const message of messages) {
    const field = FIELD_KEYWORDS.find(([pattern]) =>
      pattern.test(message),
    )?.[1];
    if (field && !fieldErrors[field]) {
      fieldErrors[field] = message;
    } else if (!field) {
      unmatched.push(message);
    }
  }

  return {
    status,
    fieldErrors,
    message:
      unmatched[0] ??
      'Revisa los campos marcados: el servicio rechazó algunos datos.',
  };
}
