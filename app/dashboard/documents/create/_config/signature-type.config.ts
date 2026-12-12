import type { DocumentSignatureType } from '../_schemas';

/**
 * Texto de interfaz de los tipos de firma (ver `DOCUMENT_SIGNATURE_TYPES`): el esquema
 * solo conoce los valores válidos, las etiquetas viven acá.
 *
 * Están en `_config/` y no dentro de `SignatureTypeField` porque hay dos consumidores que no
 * pueden discrepar: el selector que las ofrece y el resumen/encabezado del acordeón que muestra
 * el tipo ya elegido (ver `_section-progress.ts`).
 */
export const SIGNATURE_TYPE_LABELS: Record<DocumentSignatureType, string> = {
  SIMPLE: 'Firma Grafo',
  ADVANCED: 'Firma Electrónica Avanzada (e.firma)',
  BIOMETRIC: 'Firma Biométrica',
};

export const SIGNATURE_TYPE_DESCRIPTIONS: Record<DocumentSignatureType, string> = {
  SIMPLE:
    'Cada firmante utilizará su firma registrada y validará su identidad mediante una prueba de vida y un código de seguridad enviado a su correo electrónico.',
  ADVANCED:
    'Cada firmante utilizará su e.firma (FIEL) del SAT cargando su certificado (.cer), su llave privada (.key) e ingresando su contraseña.',
  BIOMETRIC:
    'Cada firmante deberá completar una prueba de vida y validar su identidad mediante reconocimiento facial; esta captura respaldará la validez de su firma.',
};

/** Tipos de firma disponibles al crear documentos nuevos. */
export const SIGNATURE_TYPE_OPTIONS: {
  value: DocumentSignatureType;
  label: string;
}[] = (['SIMPLE', 'ADVANCED', 'BIOMETRIC'] as const).map((value) => ({
  value,
  label: SIGNATURE_TYPE_LABELS[value],
}));
