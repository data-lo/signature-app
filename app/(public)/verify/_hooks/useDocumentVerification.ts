'use client';

import { translate, type MessageKey } from '@/lib/i18n/global-translator';
import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { verifyDocumentRequest } from '../_requests';

/** Por qué no se obtuvo un resultado de verificación. */
export type VerificationFailureKind =
  'FORMAT' | 'NOT_FOUND' | 'TOO_LARGE' | 'NETWORK' | 'UNKNOWN';

/** Fallo de la consulta, listo para mostrar. */
export interface VerificationFailure {
  kind: VerificationFailureKind;
  title: string;
  message: string;
}

const FAILURES: Record<
  VerificationFailureKind,
  { title: MessageKey; message: MessageKey }
> = {
  FORMAT: {
    title: 'verification.failures.FORMAT.title',
    message: 'verification.failures.FORMAT.message',
  },
  NOT_FOUND: {
    title: 'verification.failures.NOT_FOUND.title',
    message: 'verification.failures.NOT_FOUND.message',
  },
  TOO_LARGE: {
    title: 'verification.failures.TOO_LARGE.title',
    message: 'verification.failures.TOO_LARGE.message',
  },
  NETWORK: {
    title: 'verification.failures.NETWORK.title',
    message: 'verification.failures.NETWORK.message',
  },
  UNKNOWN: {
    title: 'verification.failures.UNKNOWN.title',
    message: 'verification.failures.UNKNOWN.message',
  },
};

/**
 * Traduce el error de la petición a un fallo mostrable.
 *
 * El mensaje es siempre nuestro, nunca el cuerpo del backend: así un error interno no termina en
 * una pantalla pública, y el texto es el mismo para el mismo caso.
 *
 * @param error - Lo que lanzó `verifyDocumentRequest`.
 * @returns El tipo de fallo con su título y mensaje.
 *
 * @example
 * ```ts
 * toVerificationFailure(axiosErrorWithStatus(422)).kind; // 'FORMAT'
 * ```
 */
export function toVerificationFailure(error: unknown): VerificationFailure {
  const kind = classifyFailure(error);
  const { title, message } = FAILURES[kind];
  return { kind, title: translate(title), message: translate(message) };
}

function classifyFailure(error: unknown): VerificationFailureKind {
  if (!isAxiosError(error)) return 'UNKNOWN';
  // Sin respuesta: la petición no llegó (sin red, CORS, servidor caído).
  if (!error.response) return 'NETWORK';

  switch (error.response.status) {
    case 400:
    case 415:
    case 422:
      return 'FORMAT';
    case 404:
      return 'NOT_FOUND';
    case 413:
      return 'TOO_LARGE';
    default:
      return 'UNKNOWN';
  }
}

/**
 * Consulta pública de verificación de un PDF final firmado.
 *
 * Envía sólo el archivo (ver `verifyDocumentRequest`) y no registra nada de él: ni en consola ni
 * en la telemetría. El resultado vive en la mutación, así que la página no cambia de ruta.
 *
 * @returns `verify(file)` para consultar, el `result` de una respuesta exitosa, el `failure` de
 *   una fallida, `isPending` mientras se procesa y `reset()` para volver al estado inicial.
 *
 * @example
 * ```tsx
 * const { verify, result, failure, isPending } = useDocumentVerification();
 * <Button disabled={!file || isPending} onClick={() => verify(file)}>Verificar</Button>
 * ```
 */
export function useDocumentVerification() {
  const mutation = useMutation({
    mutationFn: verifyDocumentRequest,
    retry: false,
  });

  return {
    verify: (file: File) => mutation.mutate(file),
    result: mutation.data ?? null,
    failure: mutation.error ? toVerificationFailure(mutation.error) : null,
    isPending: mutation.isPending,
    reset: mutation.reset,
  };
}
