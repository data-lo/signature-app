import { INTL_LOCALE, type AppLocale } from '@/i18n/config';

/** Texto para un precio sin importe fijo, por idioma. */
const PRICE_ON_REQUEST: Record<AppLocale, string> = {
  es: 'Precio a consultar',
  en: 'Price on request',
};

/**
 * Formatea un importe con la moneda que reporta el proveedor de pagos.
 *
 * Vive en `lib/` y no dentro de una ruta porque lo usan dos pantallas —el catálogo de planes y la
 * compra de documentos desde suscripciones— y un importe formateado de dos maneras distintas en
 * la misma aplicación se lee como dos precios distintos.
 *
 * Stripe entrega centavos (`unitAmount: 49900` = $499.00) y el código ISO en minúsculas, que
 * `Intl` exige en mayúsculas. Se divide entre 100 porque todas las monedas que manejamos son de
 * dos decimales; si alguna vez se vendiera en una de cero decimales (JPY, CLP), éste es el único
 * lugar que hay que ajustar.
 *
 * @param unitAmount - Importe en la unidad mínima de la moneda, o `null` si no está fijado.
 * @param currency - Código ISO de la moneda en minúsculas (`mxn`, `usd`).
 * @param locale - Idioma de la interfaz; decide separadores y símbolo (`MX$` en inglés).
 * @returns El importe listo para pintar, o "Precio a consultar" si no hay importe.
 *
 * @throws {RangeError} Si `currency` no es un código ISO 4217 válido.
 *
 * @example
 * ```ts
 * formatAmount(3900, 'mxn'); // "$39.00"
 * formatAmount(null, 'mxn'); // "Precio a consultar"
 * ```
 */
export function formatAmount(
  unitAmount: number | null,
  currency: string,
  locale: AppLocale = 'es',
): string {
  if (unitAmount === null) {
    return PRICE_ON_REQUEST[locale];
  }

  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(unitAmount / 100);
}
