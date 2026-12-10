import { ErrorAlert } from '@/components/ui/error-alert';

import type { VerificationFailure } from '../_hooks/useDocumentVerification';

/**
 * Fallo de la consulta: el backend rechazó el archivo o no se pudo conectar.
 *
 * Es distinto de un resultado `INVALID` o `ERROR` (ver `VerificationResult`): aquí no hubo
 * respuesta de verificación que mostrar. `role="alert"` porque llega después de que el usuario
 * presionó el botón y tiene que enterarse aunque no esté mirando esa parte de la pantalla.
 *
 * @param props.failure - Título y mensaje del fallo (ver `toVerificationFailure`).
 * @returns El aviso de error.
 *
 * @example
 * ```tsx
 * {failure && <VerificationError failure={failure} />}
 * ```
 */
export function VerificationError({
  failure,
}: {
  failure: VerificationFailure;
}) {
  return (
    <div data-failure={failure.kind}>
      <ErrorAlert title={failure.title} message={failure.message} />
    </div>
  );
}
