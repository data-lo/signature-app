import type { useTranslations } from 'next-intl';

/** Traductor sin namespace, como lo devuelve `useTranslations()` o `getTranslations()`. */
type RootTranslator = Pick<ReturnType<typeof useTranslations>, 'has'> &
  ((key: never) => string);

/** Forma de una clave con namespace: segmentos separados por punto, sin espacios. */
const MESSAGE_KEY_PATTERN = /^[\w-]+(\.[\w-]+)+$/;

/**
 * Traduce un texto si es una clave de mensaje existente; si no, lo devuelve igual.
 *
 * Sirve a los componentes que reciben un texto que puede venir de una configuración de módulo
 * —que guarda claves, porque se declara fuera de React— o ya resuelto por quien los usa: títulos de
 * `PageHeader`, migas de pan, mensajes de validación de zod. Un texto con espacios, o una clave
 * que no existe, pasa sin cambios.
 *
 * @param t - Traductor sin namespace.
 * @param text - Clave (`'navigation.documents'`) o texto ya listo para mostrar.
 * @returns El mensaje traducido, o `text` tal cual.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * const t = useTranslations();
 * translateIfKey(t, 'navigation.documents'); // 'Documentos'
 * translateIfKey(t, 'contrato.pdf'); // 'contrato.pdf'
 * ```
 */
export function translateIfKey(t: RootTranslator, text: string): string;
export function translateIfKey(
  t: RootTranslator,
  text: string | undefined,
): string | undefined;
export function translateIfKey(
  t: RootTranslator,
  text: string | undefined,
): string | undefined {
  if (!text || !MESSAGE_KEY_PATTERN.test(text)) return text;
  return t.has(text as never) ? t(text as never) : text;
}
