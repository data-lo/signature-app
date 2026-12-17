import type { AppLocale } from '@/i18n/config';
import type { Messages } from '@/i18n/messages';

/**
 * Registro de tipos de `next-intl`: con esto `useTranslations`, `getTranslations` y `t()` sólo
 * aceptan namespaces y claves que existen en los mensajes en español, y `useLocale()` devuelve
 * `AppLocale` en vez de `string`. Una clave mal escrita deja de compilar en lugar de pintarse tal
 * cual en la pantalla.
 */
declare module 'next-intl' {
  interface AppConfig {
    Locale: AppLocale;
    Messages: Messages;
  }
}
