import type {
  CreditType,
  DocumentCreditOffer,
  DocumentCreditOfferPayload,
} from '../_interfaces/document-credit-offer.interface';

/**
 * Nombres del tipo de crédito anteriores a la migración 109 de signature-server. Un backend que aún
 * no se desplegó con el renombre los sigue mandando.
 */
const LEGACY_CREDIT_TYPES: Readonly<Record<string, CreditType>> = {
  DOCUMENT_SIGNATURE: 'DOCUMENT',
  BIOMETRIC_SIGNATURE: 'BIOMETRIC',
};

/**
 * Lleva una oferta tal como llega de `GET /api/v1/payments/document-credit-offers` a la forma que
 * usa la pantalla, tolerando las dos versiones del contrato.
 *
 * - `creditType`: acepta `DOCUMENT`/`BIOMETRIC` y los nombres anteriores
 *   (`DOCUMENT_SIGNATURE`/`BIOMETRIC_SIGNATURE`). Sin tipo, la oferta es de documentos: es lo que
 *   eran todos los paquetes antes de los biométricos.
 * - `quantity`: créditos por unidad; si no viene se toma `documentsGranted`, el nombre anterior.
 *
 * Así la app funciona contra el backend viejo y el nuevo, y no importa cuál se despliegue primero.
 *
 * @param payload - Oferta recibida del backend.
 * @returns La oferta normalizada.
 *
 * @example
 * ```ts
 * normalizeDocumentCreditOffer({ ...oferta, creditType: 'BIOMETRIC_SIGNATURE', documentsGranted: 5 });
 * // { ...oferta, creditType: 'BIOMETRIC', quantity: 5 }
 * ```
 */
export function normalizeDocumentCreditOffer(
  payload: DocumentCreditOfferPayload,
): DocumentCreditOffer {
  const rawType = payload.creditType?.trim().toUpperCase() ?? '';
  const creditType: CreditType =
    rawType === 'DOCUMENT' || rawType === 'BIOMETRIC'
      ? rawType
      : (LEGACY_CREDIT_TYPES[rawType] ?? 'DOCUMENT');

  return {
    catalogPriceId: payload.catalogPriceId,
    name: payload.name,
    creditType,
    quantity: payload.quantity ?? payload.documentsGranted ?? 0,
    amount: payload.amount,
    currency: payload.currency,
    stripePriceId: payload.stripePriceId,
  };
}
