import type { MessageKey } from '@/lib/i18n/global-translator';

/**
 * Definición de los dos documentos que componen "Identidad y firma". Las tres vistas de la
 * sección (sin documentos, incompleta y completa) muestran las mismas dos tarjetas, así que sus
 * etiquetas, formatos y límites viven aquí y no repetidos en cada una.
 */

/** Nombre del documento en la API (`PATCH`/`DELETE` de documentos personales). */
export type PersonalDocumentField = 'ine' | 'signature';

export interface PersonalDocumentConfig {
  field: PersonalDocumentField;
  /** Id del input; coincide con el campo del formulario de alta (ver `_schemas.ts`). */
  inputId: 'ineFile' | 'signatureFile';
  label: MessageKey;
  /** Formatos y peso admitidos; espeja los límites del backend validados en `_schemas.ts`. */
  hint: MessageKey;
  accept: string;
  maxFileSizeMB: number;
  /** El documento dentro de una frase: "Falta tu firma digital", "¿Eliminar tu firma digital?". */
  possessiveName: MessageKey;
}

export const INE_DOCUMENT: PersonalDocumentConfig = {
  field: 'ine',
  inputId: 'ineFile',
  label: 'personalDocuments.documents.ine.label',
  hint: 'personalDocuments.documents.ine.hint',
  accept: 'application/pdf,image/jpeg,image/png',
  maxFileSizeMB: 20,
  possessiveName: 'personalDocuments.documents.ine.possessiveName',
};

export const SIGNATURE_DOCUMENT: PersonalDocumentConfig = {
  field: 'signature',
  inputId: 'signatureFile',
  label: 'personalDocuments.documents.signature.label',
  hint: 'personalDocuments.documents.signature.hint',
  accept: 'image/png',
  maxFileSizeMB: 10,
  possessiveName: 'personalDocuments.documents.signature.possessiveName',
};

export function getPersonalDocumentConfig(
  field: PersonalDocumentField,
): PersonalDocumentConfig {
  return field === 'ine' ? INE_DOCUMENT : SIGNATURE_DOCUMENT;
}
