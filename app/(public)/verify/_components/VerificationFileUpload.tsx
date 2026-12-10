'use client';

import { FormFileUpload } from '@/components/form/form-file-upload';

import {
  ACCEPTED_VERIFICATION_MIME_TYPES,
  MAX_VERIFICATION_FILE_SIZE,
} from '../_schemas';

const LABELS = {
  idle: 'Arrastra tu documento aquí o <span class="filepond--label-action">da clic para seleccionar uno</span>',
  typeNotAllowed: 'Formato no permitido',
  expectedTypes: 'Selecciona el XML de auditoría o el PDF final firmado',
  maxSizeExceeded: 'El archivo es demasiado grande',
  maxSize: 'El máximo es {filesize}',
};

interface VerificationFileUploadProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  onLoadingChange?: (isLoading: boolean) => void;
  /** Mensaje de validación del archivo elegido (ver `validateVerificationFile`). */
  errorMessage?: string;
  disabled?: boolean;
}

/**
 * Zona de carga de la consulta pública: un único XML de auditoría o PDF final firmado.
 *
 * Sólo configura `FormFileUpload` con los tipos, el tope y los textos de esta pantalla; la regla
 * que habilita el botón vive en `validateVerificationFile`, no en FilePond.
 *
 * @param props - Archivo actual, su callback, el aviso de carga local y el error de validación.
 * @returns El campo de carga.
 *
 * @example
 * ```tsx
 * <VerificationFileUpload file={file} onFileChange={setFile} errorMessage={error ?? undefined} />
 * ```
 */
export function VerificationFileUpload({
  file,
  onFileChange,
  onLoadingChange,
  errorMessage,
  disabled,
}: VerificationFileUploadProps) {
  return (
    <FormFileUpload
      name="verificationFile"
      // La sección ya lo titula "Archivo a verificar": la etiqueta queda sólo para lectores de
      // pantalla, para no repetir el texto en la pantalla.
      label={<span className="sr-only">Archivo a verificar</span>}
      value={file}
      onChange={onFileChange}
      onLoadingChange={onLoadingChange}
      errorMessage={errorMessage}
      acceptedFileTypes={ACCEPTED_VERIFICATION_MIME_TYPES}
      maxFileSize={MAX_VERIFICATION_FILE_SIZE}
      fileSizeBase={1024}
      labelIdle={LABELS.idle}
      labelFileTypeNotAllowed={LABELS.typeNotAllowed}
      labelFileTypeExpected={LABELS.expectedTypes}
      labelMaxFileSizeExceeded={LABELS.maxSizeExceeded}
      labelMaxFileSize={LABELS.maxSize}
      disabled={disabled}
    />
  );
}
