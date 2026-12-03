import type { DocumentSignatureType } from '../_schemas';

export const SIGNATURE_TYPE_LABELS: Record<DocumentSignatureType, string> = {
  SIMPLE: 'Firma Grafo',
  ADVANCED: 'Firma Electrónica Avanzada (e.firma)',
  BIOMETRIC: 'Firma Biométrica',
};

export const SIGNATURE_TYPE_DESCRIPTIONS: Record<DocumentSignatureType, string> = {
  SIMPLE: 'Cada firmante usará su firma registrada y confirmará su identidad con un código enviado a su correo electrónico.',
  ADVANCED: 'Cada firmante usará su e.firma del SAT: deberá cargar su certificado (.cer), su llave privada (.key) e ingresar su contraseña.',
  BIOMETRIC: 'Cada firmante verificará su identidad mediante reconocimiento facial y una prueba de vida desde su celular.',
};

export const SIGNATURE_TYPE_OPTIONS: {
  value: DocumentSignatureType;
  label: string;
}[] = (['SIMPLE', 'ADVANCED', 'BIOMETRIC'] as const).map((value) => ({
  value,
  label: SIGNATURE_TYPE_LABELS[value],
}));
