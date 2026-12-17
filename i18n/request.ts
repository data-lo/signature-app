import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';

import { LOCALE_COOKIE_NAME, resolveLocale } from './config';
import { MESSAGES } from './messages';

/**
 * Configuración de `next-intl` para cada petición: idioma desde la cookie y sus mensajes.
 *
 * `next-intl` la invoca al renderizar en el servidor (layout raíz, `getTranslations`). Sin cookie,
 * o con un valor que no es un idioma soportado, se sirve el idioma por omisión.
 *
 * @returns El idioma resuelto y el árbol completo de mensajes de ese idioma.
 *
 * @throws Nada: una cookie inválida se trata como ausente.
 *
 * @example
 * ```ts
 * // next.config.ts
 * const withNextIntl = createNextIntlPlugin('./i18n/request.ts');
 * ```
 */
export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const locale = resolveLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);

  return {
    locale,
    messages: MESSAGES[locale],
  };
});
