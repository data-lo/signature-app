import { AxiosError } from 'axios';

import { translate } from '@/lib/i18n/global-translator';

/**
 * Único punto de verdad para mapear un error de una mutación a un mensaje mostrable al usuario:
 * antes esta misma lógica (leer axiosError.response?.data?.message y caer a un fallback) estaba
 * declarada de forma local en cada hook de mutación, duplicada más de una decena de veces.
 *
 * El mensaje del backend se muestra tal cual (lo redacta el servidor); el de respaldo sale del
 * idioma activo de la interfaz.
 *
 * @param error - Error que rechazó la mutación (normalmente un `AxiosError`).
 * @param fallback - Texto si el backend no envió mensaje; por omisión, el error genérico traducido.
 * @returns El mensaje que se le muestra al usuario.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * toast.error(getErrorMessage(error, t('saveFailed')));
 * ```
 */
export function getErrorMessage(error: unknown, fallback?: string): string {
  const axiosError = error as AxiosError<{ message?: string }>;
  return (
    axiosError.response?.data?.message ??
    fallback ??
    translate('common.errors.unexpected')
  );
}
