'use client';

import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ZodError } from 'zod';

import { verifyDocumentRequest } from '../_requests';

/**
 * Por qué no se obtuvo un resultado de verificación.
 *
 * Son fallos de la CONSULTA, no del archivo: un archivo alterado, inválido o sin evidencia llega
 * como respuesta normal con su `status` (ver `VERIFICATION_STATUSES`) y lo explica
 * `VerificationResult`.
 */
export type VerificationFailureKind =
  | 'FORMAT'
  | 'TOO_LARGE'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'NETWORK'
  | 'UNEXPECTED_RESPONSE'
  | 'UNKNOWN';

/** Fallo de la consulta, listo para mostrar. */
export interface VerificationFailure {
  kind: VerificationFailureKind;
  title: string;
  message: string;
}

const FAILURES: Record<
  VerificationFailureKind,
  Omit<VerificationFailure, 'kind'>
> = {
  FORMAT: {
    title: 'No pudimos leer el archivo',
    message:
      'El archivo no es un XML de auditoría ni un PDF final de Firmalo, o está dañado. Revisa que sea el archivo que descargaste y vuelve a intentarlo.',
  },
  TOO_LARGE: {
    title: 'El archivo es demasiado grande',
    message:
      'El XML de auditoría puede pesar hasta 128 MB y el PDF final hasta 25 MB.',
  },
  RATE_LIMITED: {
    title: 'Demasiadas consultas seguidas',
    message:
      'Hiciste varias verificaciones en poco tiempo. Espera un minuto y vuelve a intentarlo.',
  },
  UNAVAILABLE: {
    title: 'El servicio de verificación no respondió',
    message:
      'No pudimos completar la consulta en este momento. Inténtalo de nuevo en unos minutos.',
  },
  NETWORK: {
    title: 'No pudimos conectar con el servicio',
    message:
      'Revisa tu conexión a internet e inténtalo de nuevo. Tu archivo no se envió.',
  },
  UNEXPECTED_RESPONSE: {
    title: 'No pudimos interpretar el resultado',
    message:
      'El servicio respondió algo que esta página no reconoce. Recarga la página e inténtalo de nuevo.',
  },
  UNKNOWN: {
    title: 'No pudimos verificar el archivo',
    message:
      'Ocurrió un error al procesar la consulta. Inténtalo de nuevo más tarde.',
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
 * @throws Nada.
 *
 * @example
 * ```ts
 * toVerificationFailure(axiosErrorWithStatus(429)).kind; // 'RATE_LIMITED'
 * ```
 */
export function toVerificationFailure(error: unknown): VerificationFailure {
  const kind = classifyFailure(error);
  return { kind, ...FAILURES[kind] };
}

/**
 * Tipo de fallo según el error.
 *
 * @param error - Lo que lanzó `verifyDocumentRequest`.
 * @returns El tipo de fallo.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * classifyFailure(axiosErrorWithStatus(504)); // 'UNAVAILABLE'
 * ```
 */
function classifyFailure(error: unknown): VerificationFailureKind {
  // La respuesta llegó pero con una forma que no conocemos (p. ej. un estado nuevo del backend).
  if (error instanceof ZodError) return 'UNEXPECTED_RESPONSE';
  if (!isAxiosError(error)) return 'UNKNOWN';
  // Sin respuesta: la petición no llegó (sin red, servidor de la app caído).
  if (!error.response) return 'NETWORK';

  const { status } = error.response;
  if (status === 400 || status === 415 || status === 422) return 'FORMAT';
  if (status === 413) return 'TOO_LARGE';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 502 || status === 503 || status === 504) return 'UNAVAILABLE';
  return 'UNKNOWN';
}

/**
 * Consulta pública de verificación de un XML de auditoría o un PDF final firmado.
 *
 * Envía sólo el archivo (ver `verifyDocumentRequest`) y no registra nada de él: ni en consola ni
 * en la telemetría. El resultado vive en la mutación, así que la página no cambia de ruta.
 *
 * @returns `verify(file)` para consultar, el `result` de una respuesta exitosa, el `failure` de
 *   una fallida, `isPending` mientras se procesa y `reset()` para volver al estado inicial.
 *
 * @throws Nada: los errores quedan en `failure`.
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
