import axios from 'axios';

import {
  documentVerificationResultSchema,
  type DocumentVerificationResult,
} from './_schemas';

/**
 * Cliente propio y no `@/lib/axios`: la consulta es pública y sólo debe viajar el archivo. El
 * cliente compartido agrega el JWT y las cabeceras de cuenta/organización si hay sesión, y aquí
 * no deben salir.
 *
 * Tampoco pasa por los interceptores de observabilidad: el cuerpo de esta petición es el archivo
 * del usuario (un XML con CURP e INE de los firmantes, o el PDF firmado) y nunca se registra.
 */
const publicClient = axios.create({ baseURL: '/api' });

/**
 * Ruta de la consulta: el puente de Next `app/api/verify-document/route.ts`, que la reenvía en
 * flujo a `POST /api/v1/document/public/verify` de signature-server.
 *
 * Antes iba por el rewrite genérico (`/api/api/v1/...`), que recorta el cuerpo a 25 MB: un XML de
 * auditoría más grande se quedaba 2 minutos en "Verificando…" y terminaba en error.
 */
export const VERIFY_DOCUMENT_PATH = '/verify-document';

/** Nombre del campo multipart que lleva el archivo. */
export const VERIFY_DOCUMENT_FILE_FIELD = 'file';

/**
 * Envía el archivo al backend para que lo identifique y valide su evidencia.
 *
 * @param file - XML de auditoría o PDF final, ya validado por `validateVerificationFile`.
 * @returns El resultado de la verificación.
 *
 * @throws {AxiosError} Si la consulta no llega a un resultado: 413 demasiado grande, 429 límite
 *   de consultas, 502/504 servicio no disponible o sin respuesta, otro 4xx/5xx, o sin conexión.
 *   Un archivo alterado, inválido o sin evidencia NO es un error: llega como 200 con su `status`.
 * @throws {ZodError} Si la respuesta no tiene la forma esperada.
 *
 * @example
 * ```ts
 * const result = await verifyDocumentRequest(file);
 * result.status; // 'VALID'
 * ```
 */
export async function verifyDocumentRequest(
  file: File,
): Promise<DocumentVerificationResult> {
  const formData = new FormData();
  formData.append(VERIFY_DOCUMENT_FILE_FIELD, file);

  // Sin `Content-Type` explícito: el navegador lo pone con el `boundary` del multipart.
  const { data } = await publicClient.post<{ data: unknown }>(
    VERIFY_DOCUMENT_PATH,
    formData,
  );

  return documentVerificationResultSchema.parse(data.data);
}
