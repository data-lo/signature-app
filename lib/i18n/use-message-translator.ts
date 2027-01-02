'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { translateIfKey } from './translate-if-key';

/**
 * Devuelve una función que traduce un mensaje si es una clave de traducción conocida.
 *
 * Los esquemas de zod se declaran a nivel de módulo, fuera de React, así que sus mensajes de
 * validación se escriben como claves (`'auth.validation.emailRequired'`) y se traducen aquí, al
 * pintarse en `FieldError`. Cualquier otro texto —un mensaje que ya llega traducido, o el que
 * devuelve el backend— pasa tal cual: sólo se traduce lo que existe como clave.
 *
 * @returns Una función `(message) => string | undefined` estable mientras no cambie el idioma.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * const translateMessage = useMessageTranslator();
 * translateMessage('auth.validation.emailRequired'); // 'El correo es obligatorio'
 * translateMessage('Mensaje del servidor'); // 'Mensaje del servidor'
 * ```
 */
export function useMessageTranslator(): (
  message: string | undefined,
) => string | undefined {
  const t = useTranslations();

  return useCallback(
    (message: string | undefined) => translateIfKey(t, message),
    [t],
  );
}
