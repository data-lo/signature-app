import type { MessageKey } from '@/lib/i18n/global-translator';

/**
 * Rótulo único de la compra de documentos: el mismo en el botón de la barra superior
 * (`DocumentsAvailability`), en el disparador de `CreditPurchaseDialog` y en el título del diálogo.
 * Vive en un módulo propio para que la barra superior no arrastre el diálogo a su bundle.
 *
 * @example
 * ```tsx
 * <Button>{t(BUY_DOCUMENTS_LABEL)}</Button> // "Comprar documentos"
 * ```
 */
export const BUY_DOCUMENTS_LABEL: MessageKey = 'subscriptions.purchase.document.buyLabel';

/** Rótulo de la compra de firmas biométricas, en el botón y en el título de su diálogo. */
export const BUY_BIOMETRIC_SIGNATURES_LABEL: MessageKey =
  'subscriptions.purchase.biometric.buyLabel';

/** Textos de la compra que cambian según el tipo de crédito. */
export interface CreditPurchaseTexts {
  /** Rótulo del botón y título del diálogo. */
  buyLabel: MessageKey;
  /** Advertencia junto al botón deshabilitado cuando el plan no tiene oferta de este tipo. */
  unavailableMessage: MessageKey;
  /** Descripción del diálogo de compra. */
  dialogDescription: MessageKey;
}

/**
 * Textos de cada compra. Las advertencias son las que pide la historia, palabra por palabra.
 *
 * @example
 * ```tsx
 * <p>{CREDIT_PURCHASE_TEXTS.biometric.unavailableMessage}</p>
 * // "No se pueden comprar firmas biométricas para este plan"
 * ```
 */
export const CREDIT_PURCHASE_TEXTS: Readonly<
  Record<'document' | 'biometric', CreditPurchaseTexts>
> = {
  document: {
    buyLabel: BUY_DOCUMENTS_LABEL,
    unavailableMessage: 'subscriptions.purchase.document.unavailable',
    dialogDescription: 'subscriptions.purchase.document.dialogDescription',
  },
  biometric: {
    buyLabel: BUY_BIOMETRIC_SIGNATURES_LABEL,
    unavailableMessage: 'subscriptions.purchase.biometric.unavailable',
    dialogDescription: 'subscriptions.purchase.biometric.dialogDescription',
  },
};
