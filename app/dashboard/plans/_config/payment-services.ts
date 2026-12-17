/**
 * Presentación del catálogo. El contenido —qué servicios hay, cómo se llaman y cuánto cuestan—
 * viene de Stripe; acá sólo vive cómo se muestra.
 */

import {
  translate,
  type MessageKey,
  type Translate,
} from '@/lib/i18n/global-translator';

/** Periodicidades de Stripe con rótulo propio en los mensajes (`plans.interval.*`, `plans.cadence.*`). */
const KNOWN_INTERVALS = ['day', 'week', 'month', 'year'] as const;

type KnownInterval = (typeof KNOWN_INTERVALS)[number];

/**
 * Indica si Stripe mandó una periodicidad que ya rotulamos.
 *
 * @param interval - Periodicidad de Stripe.
 * @returns `true` para `day`, `week`, `month` y `year`.
 *
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * isKnownInterval('month'); // true
 * isKnownInterval('fortnight'); // false
 * ```
 */
function isKnownInterval(interval: string): interval is KnownInterval {
  return (KNOWN_INTERVALS as readonly string[]).includes(interval);
}

/**
 * El formateo de importes se comparte con la compra de documentos desde suscripciones, así que
 * vive en `lib/format-currency`. Se re-exporta desde aquí para no tocar a quien ya lo importaba
 * de este módulo, y para que siga habiendo UNA sola implementación.
 */
export { formatAmount } from '@/lib/format-currency';

/**
 * "al mes", "cada 3 meses", o cadena vacía en un pago único.
 *
 * Se devuelve vacío en vez de "pago único" para que la tarjeta decida cómo rotularlo: el
 * importe ya se entiende solo cuando no hay recurrencia.
 *
 * @param interval - Periodicidad de Stripe (`month`, `year`…), o `null` en un pago único.
 * @param intervalCount - Cada cuántos `interval` se cobra; `null` equivale a 1.
 * @param t - Traductor; por omisión, el global.
 * @returns El rótulo en el idioma elegido ("al mes" / "per month"), o `''` sin recurrencia.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * formatInterval('month', 1); // 'al mes'
 * formatInterval('month', 3); // 'cada 3 meses'
 * formatInterval(null, null); // ''
 * ```
 */
export function formatInterval(
  interval: string | null,
  intervalCount: number | null,
  t: Translate = translate,
): string {
  if (!interval) {
    return '';
  }

  const count = intervalCount ?? 1;
  if (!isKnownInterval(interval)) {
    // Periodicidad que Stripe agregue y todavía no rotulemos: se muestra tal cual antes que
    // mentir sobre cada cuánto se cobra.
    return t('plans.interval.unknown', { count, interval });
  }

  return t(`plans.interval.${interval}` as MessageKey, { count });
}

/**
 * Rótulo de la periodicidad para el encabezado de la tarjeta: "Plan mensual", "Plan anual",
 * "Plan cada 3 meses" o "Pago único" cuando no hay recurrencia.
 *
 * @param interval - Periodicidad de Stripe (`month`, `year`…), o `null` en un pago único.
 * @param intervalCount - Cada cuántos `interval` se cobra; `null` equivale a 1.
 * @param t - Traductor; por omisión, el global.
 * @returns El rótulo en sentence case.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * formatPlanCadence('month', 1); // 'Plan mensual'
 * formatPlanCadence('month', 3); // 'Plan cada 3 meses'
 * formatPlanCadence(null, null); // 'Pago único'
 * ```
 */
export function formatPlanCadence(
  interval: string | null,
  intervalCount: number | null,
  t: Translate = translate,
): string {
  if (!interval) {
    return t('plans.cadence.oneTime');
  }

  const count = intervalCount ?? 1;
  if (!isKnownInterval(interval)) {
    return t('plans.cadence.unknown', { count, interval });
  }

  return t(`plans.cadence.${interval}` as MessageKey, { count });
}
