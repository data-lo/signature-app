/**
 * Rótulo único de la compra de documentos: el mismo en el botón de la barra superior
 * (`DocumentsAvailability`), en el disparador de `CreditPurchaseDialog` y en el título del diálogo.
 * Vive en un módulo propio para que la barra superior no arrastre el diálogo a su bundle.
 *
 * @example
 * ```tsx
 * <Button>{BUY_DOCUMENTS_LABEL}</Button> // "Comprar documentos"
 * ```
 */
export const BUY_DOCUMENTS_LABEL = 'Comprar documentos';

/** Rótulo de la compra de firmas biométricas, en el botón y en el título de su diálogo. */
export const BUY_BIOMETRIC_SIGNATURES_LABEL = 'Comprar firmas biométricas';

/** Textos de la compra que cambian según el tipo de crédito. */
export interface CreditPurchaseTexts {
  /** Rótulo del botón y título del diálogo. */
  buyLabel: string;
  /** Advertencia junto al botón deshabilitado cuando el plan no tiene oferta de este tipo. */
  unavailableMessage: string;
  /** Descripción del diálogo de compra. */
  dialogDescription: string;
  /** Sustantivo en singular con su artículo indefinido, para los mensajes de validación. */
  oneUnit: string;
  /** Sustantivo en plural, para los mensajes de validación. */
  pluralUnit: string;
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
    unavailableMessage: 'Aún no hemos habilitado los documentos individuales para este plan.',
    dialogDescription:
      'Elige cuántos paquetes de documentos quieres comprar. No modifica tu plan ni tu suscripción.',
    oneUnit: 'un documento',
    pluralUnit: 'documentos',
  },
  biometric: {
    buyLabel: BUY_BIOMETRIC_SIGNATURES_LABEL,
    unavailableMessage:
      'Aún no hemos habilitado la firma biométrica para este plan.',
    dialogDescription:
      'Elige cuántos paquetes de firmas biométricas quieres comprar. No modifica tu plan ni tu suscripción.',
    oneUnit: 'una firma biométrica',
    pluralUnit: 'firmas biométricas',
  },
};
