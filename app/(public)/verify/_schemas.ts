import { z } from 'zod';

/**
 * Estados que devuelve `POST /api/v1/document/public/verify` (signature-server,
 * `VERIFICATION_STATUS_ENUM`). El backend responde SIEMPRE 200 con uno de ellos, también cuando el
 * archivo no sirve.
 *
 * - `VALID`: el archivo corresponde a un documento y su evidencia es verificable.
 * - `COMPROMISED`: el XML dice ser de un documento con evidencia registrada, pero no coincide con
 *   ella: se modificó después de emitirse.
 * - `NOT_FOUND`: no hay ningún documento verificable asociado al archivo.
 * - `UNSUPPORTED_FILE`: no es un XML ni un PDF.
 * - `INVALID_FILE`: tiene la extensión correcta pero no se pudo procesar (dañado, vacío, no es un
 *   XML de auditoría de Firmalo o supera el tamaño máximo).
 *
 * Bug corregido: la app esperaba `INVALID`, `PENDING` y `ERROR`, que el backend nunca manda. Todo
 * archivo alterado o inválido rompía la validación de la respuesta y caía en el genérico
 * "Ocurrió un error al procesar la consulta", sin decir qué pasaba con el archivo.
 */
export const VERIFICATION_STATUSES = [
  'VALID',
  'COMPROMISED',
  'NOT_FOUND',
  'UNSUPPORTED_FILE',
  'INVALID_FILE',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/** Tipo de archivo que identificó el backend (`VERIFICATION_ARTIFACT_TYPE_ENUM`). */
export const VERIFIED_ARTIFACT_TYPES = ['AUDIT_XML', 'FINAL_DOCUMENT'] as const;

export type VerifiedArtifactType = (typeof VERIFIED_ARTIFACT_TYPES)[number];

/**
 * Respuesta de `POST /api/v1/document/public/verify` (dentro de `data`).
 *
 * `document` sólo llega con `VALID`; `artifactType`, cuando el backend llegó a reconocer el tipo
 * de archivo. Lo que no llega se oculta en pantalla en vez de pintarse vacío (ver `InfoRow`).
 */
export const documentVerificationResultSchema = z.object({
  status: z.enum(VERIFICATION_STATUSES),
  artifactType: z.enum(VERIFIED_ARTIFACT_TYPES).nullish(),
  /** Texto del backend para el estado. La pantalla usa el suyo; éste queda como detalle. */
  message: z.string().nullish(),
  document: z
    .object({
      id: z.string(),
      fileName: z.string().nullish(),
      /** ISO 8601 en UTC. */
      signedAt: z.string().nullish(),
    })
    .nullish(),
});

export type DocumentVerificationResult = z.infer<
  typeof documentVerificationResultSchema
>;

/**
 * Tope del XML de auditoría: 128 MiB, el mismo que el backend (`MAX_VERIFICATION_XML_BYTES`).
 * Lleva las imágenes de identidad de cada firmante en base64, así que puede ser grande.
 */
export const MAX_VERIFICATION_XML_SIZE = 128 * 1024 * 1024;

/**
 * Tope del PDF final: 25 MiB, el del backend (`MAX_VERIFICATION_PDF_BYTES` = 20 MiB del PDF
 * original + 5 MiB de la hoja de firmas).
 */
export const MAX_VERIFICATION_PDF_SIZE = 25 * 1024 * 1024;

/** Tope que se le da al selector de archivos: el mayor de los dos; cada tipo se revisa después. */
export const MAX_VERIFICATION_FILE_SIZE = MAX_VERIFICATION_XML_SIZE;

/** Tipos MIME que ofrece el selector. Algunos sistemas informan el XML como `text/xml`. */
export const ACCEPTED_VERIFICATION_MIME_TYPES = [
  'application/xml',
  'text/xml',
  'application/pdf',
];

/** Extensión, MIME admitidos y tope de cada tipo de archivo. */
const ACCEPTED_FILES = [
  {
    extension: '.xml',
    mimeTypes: ['application/xml', 'text/xml'],
    maxSize: MAX_VERIFICATION_XML_SIZE,
    tooLargeMessage: 'El XML de auditoría debe pesar como máximo 128 MB.',
  },
  {
    extension: '.pdf',
    mimeTypes: ['application/pdf'],
    maxSize: MAX_VERIFICATION_PDF_SIZE,
    tooLargeMessage: 'El PDF final debe pesar como máximo 25 MB.',
  },
] as const;

export const UNSUPPORTED_VERIFICATION_FILE_MESSAGE =
  'Solo se acepta el XML de auditoría (.xml) o el PDF final firmado (.pdf).';

/**
 * Valida el archivo seleccionado antes de enviarlo: extensión, MIME informado y tope de su tipo.
 *
 * Revisar el tamaño aquí evita subir decenas de megas para que el backend los rechace.
 *
 * @param file - Archivo elegido, o `null` si se quitó.
 * @returns `null` si es válido; si no, el mensaje para mostrar. Sin archivo no hay mensaje.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * validateVerificationFile(new File(['x'], 'a.docx')); // UNSUPPORTED_VERIFICATION_FILE_MESSAGE
 * validateVerificationFile(new File(['<a/>'], 'auditoria.xml', { type: 'text/xml' })); // null
 * ```
 */
export function validateVerificationFile(file: File | null): string | null {
  if (!file) return null;

  const name = file.name.toLowerCase();
  const accepted = ACCEPTED_FILES.find(({ extension }) =>
    name.endsWith(extension),
  );
  const type = file.type.toLowerCase();
  if (
    !accepted ||
    (type !== '' && !(accepted.mimeTypes as readonly string[]).includes(type))
  ) {
    return UNSUPPORTED_VERIFICATION_FILE_MESSAGE;
  }
  if (file.size === 0) return 'El archivo está vacío.';
  if (file.size > accepted.maxSize) return accepted.tooLargeMessage;
  return null;
}
