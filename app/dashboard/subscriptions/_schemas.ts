import { z } from 'zod';
import type { CreditType } from './_interfaces/credit-offer.interface';
import { CREDIT_PURCHASE_TEXTS } from './_utils/purchase-labels';

/**
 * Máximo de unidades de una oferta que se pueden comprar en un solo Checkout.
 *
 * Copia de `MAX_DOCUMENT_CREDITS_PER_PURCHASE` en signature-server, sólo para avisar antes de
 * enviar. **La que decide es la del backend**: si alguna vez difieren, el backend responde con
 * `field: 'quantity'` y el formulario muestra su mensaje en el mismo sitio.
 */
export const MAX_DOCUMENT_CREDITS_PER_PURCHASE = 100;

/**
 * Esquema de la compra de créditos sueltos —qué oferta y cuántas unidades— con los mensajes del
 * tipo de crédito que se compra. Las reglas son las mismas para los dos tipos.
 *
 * `quantity` se valida con `z.coerce.number()` porque el `<input type="number">` entrega TEXTO:
 * la coerción es lo que transforma `"5"` en `5` antes de que `handleSubmit` entregue los valores,
 * y lo que hace que un campo vacío llegue como `0` y caiga en el mínimo en vez de pasar como
 * válido. Los mensajes de documentos son los mismos que responde el backend.
 *
 * @param creditType - Tipo de crédito, para redactar los mensajes; por omisión `document`.
 * @returns El esquema de Zod del formulario.
 *
 * @example
 * ```ts
 * createCreditPurchaseSchema('biometric').safeParse({ catalogPriceId: 'p-1', quantity: '0' });
 * // error: "Debes seleccionar al menos una firma biométrica."
 * ```
 */
export function createCreditPurchaseSchema(
  creditType: CreditType = 'document',
) {
  const { oneUnit, pluralUnit } = CREDIT_PURCHASE_TEXTS[creditType];
  return z.object({
    catalogPriceId: z
      .string()
      .min(1, `Selecciona un paquete de ${pluralUnit}.`),
    quantity: z.coerce
      .number({ error: 'Ingresa una cantidad válida.' })
      .int('La cantidad debe ser un número entero.')
      .min(1, `Debes seleccionar al menos ${oneUnit}.`)
      .max(
        MAX_DOCUMENT_CREDITS_PER_PURCHASE,
        `Puedes comprar máximo ${MAX_DOCUMENT_CREDITS_PER_PURCHASE} ${pluralUnit}.`,
      ),
  });
}

/** Compra de documentos sueltos: el esquema con los mensajes de documentos. */
export const documentCreditPurchaseSchema =
  createCreditPurchaseSchema('document');

/** Valores tal como viven en el formulario: la cantidad puede ser texto mientras se escribe. */
export type DocumentCreditPurchaseFormInput = z.input<
  typeof documentCreditPurchaseSchema
>;

/** Valores ya validados y transformados: la cantidad es un número entero. */
export type DocumentCreditPurchaseFormValues = z.output<
  typeof documentCreditPurchaseSchema
>;
