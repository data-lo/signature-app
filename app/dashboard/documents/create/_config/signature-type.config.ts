import type { MessageKey } from '@/lib/i18n/global-translator';
import type { DocumentSignatureType } from '../_schemas';

/**
 * Texto de interfaz de los tipos de firma (ver `DOCUMENT_SIGNATURE_TYPES`): el esquema
 * solo conoce los valores válidos, las etiquetas viven acá.
 *
 * Están en `_config/` y no dentro de `SignatureTypeField` porque hay dos consumidores que no
 * pueden discrepar: el selector que las ofrece y el resumen/encabezado del acordeón que muestra
 * el tipo ya elegido (ver `_section-progress.ts`).
 */
export const SIGNATURE_TYPE_LABELS = {
  SIMPLE: 'documentCreate.signatureTypes.SIMPLE.label',
  ADVANCED: 'documentCreate.signatureTypes.ADVANCED.label',
  BIOMETRIC: 'documentCreate.signatureTypes.BIOMETRIC.label',
} as const satisfies Record<DocumentSignatureType, MessageKey>;

export const SIGNATURE_TYPE_DESCRIPTIONS = {
  SIMPLE: 'documentCreate.signatureTypes.SIMPLE.description',
  ADVANCED: 'documentCreate.signatureTypes.ADVANCED.description',
  BIOMETRIC: 'documentCreate.signatureTypes.BIOMETRIC.description',
} as const satisfies Record<DocumentSignatureType, MessageKey>;

/** Tipos de firma disponibles al crear documentos nuevos. */
export const SIGNATURE_TYPE_OPTIONS: {
  value: DocumentSignatureType;
  label: MessageKey;
}[] = (['SIMPLE', 'ADVANCED', 'BIOMETRIC'] as const).map((value) => ({
  value,
  label: SIGNATURE_TYPE_LABELS[value],
}));
