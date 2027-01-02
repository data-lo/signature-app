'use client';

import { useTranslations } from 'next-intl';

import { filePondAction } from '@/components/form/use-file-pond-labels';
import { FormFileUpload } from '@/components/form/form-file-upload';

import {
  ACCEPTED_VERIFICATION_MIME_TYPES,
  MAX_VERIFICATION_FILE_SIZE,
} from '../_schemas';

interface VerificationFileUploadProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  onLoadingChange?: (isLoading: boolean) => void;
  /** Mensaje de validación del archivo elegido (ver `validateVerificationFile`). */
  errorMessage?: string;
  disabled?: boolean;
}

/**
 * Zona de carga de la consulta pública: un único PDF final firmado.
 *
 * Sólo configura `FormFileUpload` con los tipos, el tope y los textos de esta pantalla; la regla
 * que habilita el botón vive en `verificationFileSchema`, no en FilePond.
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
  const t = useTranslations('verification.upload');
  return (
    <FormFileUpload
      name="verificationFile"
      // La sección ya lo titula "Archivo a verificar": la etiqueta queda sólo para lectores de
      // pantalla, para no repetir el texto en la pantalla.
      label={<span className="sr-only">{t('label')}</span>}
      value={file}
      onChange={onFileChange}
      onLoadingChange={onLoadingChange}
      errorMessage={errorMessage}
      acceptedFileTypes={ACCEPTED_VERIFICATION_MIME_TYPES}
      maxFileSize={MAX_VERIFICATION_FILE_SIZE}
      fileSizeBase={1024}
      labelIdle={t.markup('idle', { action: filePondAction })}
      labelFileTypeNotAllowed={t('typeNotAllowed')}
      labelFileTypeExpected={t('expectedTypes')}
      labelMaxFileSizeExceeded={t('maxSizeExceeded')}
      labelMaxFileSize={t('maxSize')}
      disabled={disabled}
    />
  );
}
