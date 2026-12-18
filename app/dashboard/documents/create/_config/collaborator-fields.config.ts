import type { MessageKey } from '@/lib/i18n/global-translator';
import type { SignerFormValues, WitnessFormValues } from '../_schemas';

/**
 * Configuración de los campos de texto de un participante (`CollaboratorFormItem`). Existe para
 * quitar la repetición de bloques `<Controller>` idénticos por campo, sin perder tipado: `name`
 * está acotado a las llaves reales del colaborador, así que renombrar un campo del esquema
 * rompe la compilación aquí en vez de fallar en silencio en tiempo de ejecución. Se arma sobre la
 * UNIÓN de llaves de firmante y testigo (no sobre `keyof CollaboratorFormValues`, que al ser
 * unión discriminada solo expone las llaves comunes): `signerTaxId` solo existe en el firmante.
 */
export interface CollaboratorFieldConfig {
  name: Extract<
    keyof SignerFormValues | keyof WitnessFormValues,
    'firstName' | 'lastName' | 'email' | 'signerTaxId'
  >;
  label: MessageKey;
  type: 'text' | 'email';
  placeholder?: MessageKey;
  /** Texto de ayuda visible debajo del campo, enlazado con `aria-describedby`. */
  description?: MessageKey;
  required: boolean;
}

/** Nombre y apellido: se renderizan juntos en una grilla de dos columnas. */
export const COLLABORATOR_NAME_FIELDS: readonly CollaboratorFieldConfig[] = [
  {
    name: 'firstName',
    label: 'documentCreate.fields.firstName',
    type: 'text',
    placeholder: 'documentCreate.fields.firstNamePlaceholder',
    required: true,
  },
  {
    name: 'lastName',
    label: 'documentCreate.fields.lastName',
    type: 'text',
    placeholder: 'documentCreate.fields.lastNamePlaceholder',
    required: true,
  },
];

export const COLLABORATOR_EMAIL_FIELD: CollaboratorFieldConfig = {
  name: 'email',
  label: 'documentCreate.fields.email',
  type: 'email',
  placeholder: 'documentCreate.fields.emailPlaceholder',
  required: true,
};

/**
 * RFC opcional del firmante, sólo con firma FIEL (la decisión de mostrarlo es del componente, ver
 * `CollaboratorFormItem`). Si se captura, al firmar debe coincidir con el del certificado; la
 * ayuda lo dice siempre, sin esperar a que haya un error.
 */
export const COLLABORATOR_SIGNER_TAX_ID_FIELD: CollaboratorFieldConfig = {
  name: 'signerTaxId',
  label: 'documentCreate.fields.taxId',
  type: 'text',
  placeholder: 'documentCreate.fields.taxIdPlaceholder',
  description: 'documentCreate.fields.taxIdHelp',
  required: false,
};
