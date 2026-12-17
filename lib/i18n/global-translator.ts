import type { MessageKeys, NestedKeyOf, useTranslations } from 'next-intl';

import { DEFAULT_LOCALE, type AppLocale } from '@/i18n/config';
import type { Messages } from '@/i18n/messages';

/** Cualquier clave de mensaje, con su namespace (`'common.errors.unexpected'`). */
export type MessageKey = MessageKeys<Messages, NestedKeyOf<Messages>>;

/** Valores de los marcadores `{nombre}` de un mensaje. */
export type TranslationValues = Record<string, string | number | Date>;

/**
 * Firma común de los traductores que reciben las funciones puras de `lib/` y de `_config/`: el
 * global (`translate`) o el del hook (`useTranslate`).
 */
export type Translate = (key: MessageKey, values?: TranslationValues) => string;

/** Traductor sin namespace, con acceso a cualquier clave por su ruta completa. */
export type GlobalTranslator = ReturnType<typeof useTranslations>;

let currentTranslator: GlobalTranslator | null = null;
let currentLocale: AppLocale = DEFAULT_LOCALE;

/**
 * Registra el traductor del idioma activo para el código que no es un componente.
 *
 * Lo llama `TranslatorBridge` (montado en `Providers`) cada vez que cambia el idioma. Existe para
 * los pocos lugares que traducen fuera del árbol de React —callbacks de React Query, utilidades de
 * `lib/`—, donde no se puede llamar a `useTranslations`. Sólo vive en el navegador: en el servidor
 * un valor de módulo es compartido entre peticiones de usuarios con distinto idioma, por eso el
 * puente lo registra en un efecto y no durante el render.
 *
 * @param translator - Resultado de `useTranslations()` sin namespace.
 * @param locale - Idioma de ese traductor.
 * @returns Nada.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * setGlobalTranslator(t, 'en');
 * ```
 */
export function setGlobalTranslator(
  translator: GlobalTranslator,
  locale: AppLocale,
): void {
  currentTranslator = translator;
  currentLocale = locale;
}

/**
 * Traduce una clave fuera de un componente, con el idioma que eligió el usuario.
 *
 * Usarla sólo desde manejadores de eventos o callbacks asíncronos del navegador; durante el render
 * se usa `useTranslations`. Si el puente todavía no se montó (p. ej. en una prueba unitaria sin
 * provider) devuelve la propia clave, para que el fallo sea visible y no silencioso.
 *
 * @param key - Ruta completa de la clave, con namespace (`'common.errors.unexpected'`).
 * @param values - Valores para los marcadores `{nombre}` del mensaje.
 * @returns El mensaje traducido, o la clave si aún no hay traductor registrado.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * toast.error(translate('common.errors.unexpected'));
 * ```
 */
export function translate(
  key: MessageKey,
  values?: TranslationValues,
): string {
  if (!currentTranslator) return key;
  return currentTranslator(key as never, values as never);
}

/**
 * Idioma activo para el código que no es un componente (formatos en callbacks).
 *
 * @returns El idioma registrado por el puente, o el idioma por omisión si aún no hay uno.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * formatShortDate(date, getCurrentLocale());
 * ```
 */
export function getCurrentLocale(): AppLocale {
  return currentLocale;
}
