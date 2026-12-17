'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { setGlobalTranslator } from '@/lib/i18n/global-translator';

/**
 * Publica el traductor del idioma activo para el código que no es un componente.
 *
 * No pinta nada. Se monta una sola vez dentro de `NextIntlClientProvider` y vuelve a registrar el
 * traductor cuando el usuario cambia de idioma. Ver `lib/i18n/global-translator.ts`.
 *
 * @returns `null`.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <NextIntlClientProvider>
 *   <TranslatorBridge />
 * </NextIntlClientProvider>
 * ```
 */
export function TranslatorBridge(): null {
  const t = useTranslations();
  const locale = useLocale();

  useEffect(() => {
    setGlobalTranslator(t, locale);
  }, [t, locale]);

  return null;
}
