/**
 * Idiomas de la interfaz y dónde se guarda la preferencia del usuario.
 *
 * La aplicación NO usa rutas por idioma (`/en/...`): el idioma es una preferencia del navegador,
 * guardada en una cookie que el servidor lee en cada petición (ver `i18n/request.ts`). Así la
 * elección sobrevive a recargas y a visitas posteriores, y ningún enlace de correo, QR o marcador
 * existente cambia de forma.
 */

/** Idiomas disponibles, en el orden en que los ofrece el selector. */
export const LOCALES = ['es', 'en'] as const;

/** Idioma de la interfaz. */
export type AppLocale = (typeof LOCALES)[number];

/** Idioma de quien todavía no eligió uno: el producto nació en español para México. */
export const DEFAULT_LOCALE: AppLocale = 'es';

/** Cookie con la preferencia. Es el nombre que `next-intl` usa por convención. */
export const LOCALE_COOKIE_NAME = 'NEXT_LOCALE';

/** Vigencia de la cookie de idioma: un año, renovado cada vez que el usuario cambia de idioma. */
export const LOCALE_COOKIE_MAX_AGE_DAYS = 365;

/**
 * Etiqueta BCP 47 con región que se entrega a `Intl` para fechas, números y monedas.
 *
 * El español es el de México; el inglés, el de Estados Unidos (mes antes del día).
 */
export const INTL_LOCALE: Record<AppLocale, string> = {
  es: 'es-MX',
  en: 'en-US',
};

/**
 * Indica si un valor cualquiera es un idioma soportado.
 *
 * @param value - Valor a comprobar, normalmente el de la cookie.
 * @returns `true` si es uno de `LOCALES`.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * isAppLocale('en'); // true
 * isAppLocale('fr'); // false
 * ```
 */
export function isAppLocale(value: unknown): value is AppLocale {
  return (
    typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
  );
}

/**
 * Convierte el valor de la cookie en un idioma soportado.
 *
 * @param value - Valor de la cookie `NEXT_LOCALE`, o `undefined` si no existe.
 * @returns El idioma guardado, o `DEFAULT_LOCALE` si no hay uno válido.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * resolveLocale('en'); // 'en'
 * resolveLocale(undefined); // 'es'
 * ```
 */
export function resolveLocale(value: string | undefined | null): AppLocale {
  return isAppLocale(value) ? value : DEFAULT_LOCALE;
}
