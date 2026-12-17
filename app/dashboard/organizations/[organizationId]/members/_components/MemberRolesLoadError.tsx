'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { ErrorAlert } from '@/components/ui/error-alert';

/** Texto del error. Dice qué hacer, no qué falló por dentro. */
export const ROLES_LOAD_ERROR_MESSAGE =
  'members.rolesLoadError';

/**
 * El aviso de que el catálogo de roles no se pudo cargar.
 *
 * Vive aparte porque lo muestran los DOS modales que eligen rol —invitar y editar rol— y los dos
 * se abren sobre un diálogo: la única salida que tiene quien lo lee es cerrar y volver a abrir,
 * que es justo lo que dice el mensaje. Tenerlo repetido en cada modal ya se pagó una vez: el
 * filtrado de roles se arregló sólo en "Invitar miembro" y "Editar rol" se quedó atrás.
 *
 * @returns El bloque de error, anunciado como alerta para un lector de pantalla.
 *
 * @example
 * ```tsx
 * if (rolesQuery.isError) return <MemberRolesLoadError />;
 * ```
 */
export default function MemberRolesLoadError() {
  const tr = useTranslate();
  return <ErrorAlert message={tr(ROLES_LOAD_ERROR_MESSAGE)} />;
}
