'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import type { MessageKey, Translate, TranslationValues } from './global-translator';

/**
 * Traductor por clave completa para pasarlo a funciones puras durante el render.
 *
 * Las funciones de configuración (chips de filtros, etiquetas de estado) reciben un `Translate`
 * en lugar de llamar a un hook. Durante el render se les pasa éste, que sale del idioma de la
 * petición; el traductor global (`translate`) queda para callbacks del navegador.
 *
 * @returns Una función `(key, values?) => string` estable mientras no cambie el idioma.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * const translate = useTranslate();
 * const chips = activeFilterChips(filters, translate);
 * ```
 */
export function useTranslate(): Translate {
  const t = useTranslations();

  return useCallback(
    (key: MessageKey, values?: TranslationValues) =>
      t(key as never, values as never),
    [t],
  );
}
