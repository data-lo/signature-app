import type { AppLocale } from '@/i18n/config';
import {
  translate,
  type MessageKey,
  type Translate,
} from '@/lib/i18n/global-translator';

/**
 * Claves del catálogo estático de permisos del backend (`static-permission-catalog.ts` de
 * `signature-server`) que tienen descripción traducida en `permissions.catalog.*`.
 *
 * El backend manda la descripción en español y es la fuente de verdad en ese idioma; para que la
 * vista en inglés no mezcle idiomas, en inglés las claves conocidas se rotulan desde los mensajes.
 * Un permiso fuera de esta lista —los del catálogo propio de cada organización, que escribe el
 * usuario— se muestra tal como llega.
 */
const TRANSLATED_PERMISSION_KEYS = new Set([
  'ORGANIZATION.READ',
  'ORGANIZATION.UPDATE',
  'BILLING.READ',
  'BILLING.MANAGE',
  'MEMBER.READ',
  'MEMBER.INVITE',
  'MEMBER.UPDATE',
  'MEMBER.REMOVE',
  'ROLE.READ',
  'ROLE.MANAGE',
  'DOCUMENT.CREATE',
  'DOCUMENT.READ_OWN',
  'DOCUMENT.READ_ORGANIZATION',
  'DOCUMENT.SEND_SIGNATURE_REQUEST',
  'DOCUMENT.SIGN_SELF',
  'DOCUMENT.APPROVE',
  'DOCUMENT.CANCEL',
  'DIRECTORY.READ',
  'DIRECTORY.CREATE',
  'DIRECTORY.UPDATE',
  'DIRECTORY.DELETE',
  'API_KEY.MANAGE',
  'INTEGRATION_SETTINGS.READ',
  'INTEGRATION_SETTINGS.UPDATE',
  'WEBHOOK.READ',
  'WEBHOOK.MANAGE',
]);

/**
 * Descripción de un permiso en el idioma elegido.
 *
 * @param permission - Permiso tal como llega del backend: su `key` decide si hay traducción y su
 *   `description` es lo que se muestra cuando no la hay.
 * @param locale - Idioma de la interfaz. En español se muestra siempre la descripción del backend.
 * @param t - Traductor; por omisión, el global.
 * @returns En inglés, la descripción traducida del catálogo estático; en español, o si la clave
 *   no es del catálogo, la del backend.
 *
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * permissionDescription({ key: 'MEMBER.READ', description: 'VER MIEMBROS' }, 'en'); // 'VIEW MEMBERS'
 * permissionDescription({ key: 'MEMBER.READ', description: 'VER MIEMBROS' }, 'es'); // 'VER MIEMBROS'
 * permissionDescription({ key: 'custom.1', description: 'Aprobar contratos' }, 'en'); // 'Aprobar contratos'
 * ```
 */
export function permissionDescription(
  permission: { key: string; description: string },
  locale: AppLocale,
  t: Translate = translate,
): string {
  if (locale === 'es' || !TRANSLATED_PERMISSION_KEYS.has(permission.key)) {
    return permission.description;
  }
  return t(
    `permissions.catalog.${permission.key.replace('.', '_')}` as MessageKey,
  );
}
