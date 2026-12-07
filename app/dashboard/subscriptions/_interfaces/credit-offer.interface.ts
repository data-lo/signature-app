/**
 * Un paquete de créditos que la cuenta activa puede comprar, tal como llega dentro de
 * `GET /api/v1/payments/credit-offers`.
 *
 * Espejo de `CreditOfferResponse` en signature-server. **Todo sale del catálogo local**
 * sincronizado desde Stripe: ni el precio ni la cantidad de créditos se escriben en esta app.
 * Qué oferta llega depende del plan vigente de la cuenta, que resuelve el backend. El tipo de
 * crédito no viaja en la oferta: lo dice la llave de `CreditOffers` bajo la que llega.
 */
export interface CreditOffer {
  /** Id del catálogo LOCAL. Es lo que se manda de vuelta para abrir el Checkout. */
  catalogPriceId: string;
  name: string;
  /** Créditos que acredita UNA unidad del paquete cuando el pago se confirma. */
  quantity: number;
  /** Importe en la unidad mínima de la moneda (centavos), como en el resto del módulo. */
  amount: number;
  /** Código ISO en minúsculas: `mxn`, `usd`. */
  currency: string;
  /**
   * `price_...` del proveedor. Llega porque el contrato lo incluye, pero **no se usa para
   * comprar**: el Checkout se abre con `catalogPriceId` y es el backend quien resuelve el precio
   * de Stripe. Mandarlo desde acá permitiría cobrar un precio distinto al que se mostró.
   */
  stripePriceId: string;
}

/**
 * La oferta de cada tipo de crédito para la cuenta activa. Espejo de
 * `AvailableCreditOffersResponse` en signature-server: las dos llaves siempre llegan, y `null`
 * significa que el plan no tiene oferta de ese tipo (no es un error).
 */
export interface CreditOffers {
  /** Paquete de créditos para crear documentos. */
  document: CreditOffer | null;
  /** Paquete de créditos de firma biométrica. */
  biometric: CreditOffer | null;
}

/** Tipo de crédito, con el mismo nombre que su llave en `CreditOffers`. */
export type CreditType = keyof CreditOffers;

/**
 * Lo que se manda para abrir el Checkout de documentos: la oferta y cuántas unidades se compran.
 *
 * Espejo de `CreateDocumentCreditCheckoutDto` en signature-server. **Son los dos únicos campos**:
 * el importe y los créditos a recibir los calcula el backend desde su catálogo, así que mandarlos
 * sólo abriría la puerta a que alguien creyera que cuentan.
 */
export interface DocumentCreditCheckoutInput {
  /** Id del catálogo LOCAL de la oferta elegida. */
  catalogPriceId: string;
  /** Unidades de la oferta, ya como número entero entre 1 y el máximo por compra. */
  quantity: number;
}
