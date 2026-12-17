import { translate, type MessageKey } from '@/lib/i18n/global-translator';
import { z } from 'zod';

/**
 * Estados que devuelve la verificación pública de un archivo.
 *
 * - `VALID`: el archivo corresponde a un documento y su evidencia es verificable.
 * - `INVALID`: no se pudo comprobar la integridad del archivo.
 * - `NOT_FOUND`: no hay evidencia registrada para el archivo.
 * - `PENDING`: el documento existe, pero su evidencia o sellado sigue pendiente.
 * - `ERROR`: el archivo no tiene un formato válido o no se pudo procesar.
 */
export const VERIFICATION_STATUSES = [
  'VALID',
  'INVALID',
  'NOT_FOUND',
  'PENDING',
  'ERROR',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/** Tipo de archivo que identificó el backend. */
export const VERIFIED_FILE_TYPES = ['AUDIT_XML', 'FINAL_PDF'] as const;

/**
 * Respuesta de `POST /api/v1/document/public/verify` (dentro de `data`).
 *
 * Todo lo que no es `status` es opcional y anulable: según el estado, el backend puede no tener
 * documento vinculado ni evidencia que mostrar, y la pantalla oculta lo que no llega en vez de
 * pintarlo vacío (ver `InfoRow`).
 */
export const documentVerificationResultSchema = z.object({
  status: z.enum(VERIFICATION_STATUSES),
  fileType: z.enum(VERIFIED_FILE_TYPES).nullish(),
  /** Detalle del backend para el estado (p. ej. por qué no se pudo comprobar). */
  message: z.string().nullish(),
  document: z
    .object({
      id: z.string(),
      fileName: z.string().nullish(),
      status: z.string().nullish(),
      /** ISO 8601 en UTC. */
      signedAt: z.string().nullish(),
    })
    .nullish(),
  evidence: z
    .object({
      /** SHA-256 hex del XML de auditoría (`document_seals.verification_record_digest`). */
      verificationRecordDigest: z.string().nullish(),
      /** SHA-256 hex del PDF firmado. */
      signedHash: z.string().nullish(),
      /** ISO 8601 en UTC: cuándo el PSC emitió la constancia. */
      sealedAt: z.string().nullish(),
    })
    .nullish(),
});

export type DocumentVerificationResult = z.infer<
  typeof documentVerificationResultSchema
>;

/** Tope de tamaño del PDF final: 50 MiB. */
export const MAX_VERIFICATION_FILE_SIZE = 50 * 1024 * 1024;

/** Formato admitido actualmente por la pantalla pública. */
export const ACCEPTED_VERIFICATION_MIME_TYPES = ['application/pdf'];

/** Comprueba la extensión, el MIME informado y el tamaño del archivo. */
export const verificationFileSchema = z
  .instanceof(File, { message: 'verification.validation.fileRequired' })
  .refine(
    (file) => {
      const name = file.name.toLowerCase();
      const hasValidExtension = name.endsWith('.pdf');
      const hasValidType =
        file.type === '' ||
        ACCEPTED_VERIFICATION_MIME_TYPES.includes(file.type);
      return hasValidExtension && hasValidType;
    },
    {
      message: 'verification.validation.pdfOnly',
    },
  )
  .refine((file) => file.size > 0, { message: 'verification.validation.empty' })
  .refine((file) => file.size <= MAX_VERIFICATION_FILE_SIZE, {
    message: 'verification.validation.tooLarge',
  });

/**
 * Valida el archivo seleccionado.
 *
 * @param file - Archivo elegido, o `null` si se quitó.
 * @returns `null` si es válido; si no, el mensaje para mostrar. Sin archivo no hay mensaje.
 *
 * @example
 * ```ts
 * validateVerificationFile(new File(['x'], 'a.docx')); // 'Solo se acepta el PDF final firmado (.pdf).' 
 * ```
 */
export function validateVerificationFile(file: File | null): string | null {
  if (!file) return null;
  const result = verificationFileSchema.safeParse(file);
  const message = result.success ? undefined : result.error.issues[0]?.message;
  return message ? translate(message as MessageKey) : null;
}
