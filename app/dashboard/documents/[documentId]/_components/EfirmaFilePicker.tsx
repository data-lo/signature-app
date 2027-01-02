'use client';

import { useFilePondLabels, filePondAction } from '@/components/form/use-file-pond-labels';
import { useTranslations } from 'next-intl';
import { FieldError } from '@/components/ui/field';
import { useState } from 'react';
import { FilePond, registerPlugin } from 'react-filepond';
import { FileStatus, type FilePondFile } from 'filepond';
import FilePondPluginFileValidateSize from 'filepond-plugin-file-validate-size';
import 'filepond/dist/filepond.min.css';

registerPlugin(FilePondPluginFileValidateSize);

/** .key/.cer no tienen un MIME type confiable entre navegadores/SO — se valida por extensión
 * real del archivo (`item.fileExtension`), no por `acceptedFileTypes` (que compara MIME). */
const MAX_FILE_SIZE_LABEL = '256KB';

interface EfirmaFilePickerProps {
  /** Sin el punto, ej. 'key' o 'cer'. */
  extension: string;
  /** Ej. 'llave privada' o 'certificado', usado en los mensajes al usuario. */
  fileLabel: string;
  onFileSelected: (file: File | null) => void;
}

/** Extraída para poder probarla sin simular drag&drop de FilePond en jsdom. */
export function matchesExtension(
  fileExtension: string,
  expectedExtension: string,
): boolean {
  return fileExtension.toLowerCase() === expectedExtension.toLowerCase();
}

export default function EfirmaFilePicker({
  extension,
  fileLabel,
  onFileSelected,
}: EfirmaFilePickerProps) {
  const t = useTranslations('documentDetail.filePicker');
  const filePondLabels = useFilePondLabels();
  const [extensionError, setExtensionError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-1">
      <FilePond
        {...filePondLabels}
        allowMultiple={false}
        maxFiles={1}
        credits={false}
        maxFileSize={MAX_FILE_SIZE_LABEL}
        labelMaxFileSizeExceeded={t('maxSize', { maxSize: MAX_FILE_SIZE_LABEL })}
        labelIdle={t.markup('idle', { fileLabel, extension, action: filePondAction })}
        beforeAddFile={(item: FilePondFile) => {
          const isValidExtension = matchesExtension(
            item.fileExtension,
            extension,
          );
          setExtensionError(
            isValidExtension
              ? null
              : t('wrongExtension', { extension }),
          );
          return isValidExtension;
        }}
        onupdatefiles={(fileItems) => {
          const item = fileItems[0];
          if (!item) {
            onFileSelected(null);
            return;
          }
          if (item.status !== FileStatus.IDLE) return;
          onFileSelected(item.file as File);
        }}
        onremovefile={() => {
          // Bug corregido: FilePond dispara este evento también cuando `beforeAddFile` acaba de
          // rechazar un archivo (lo agrega y lo remueve internamente) — limpiar `extensionError`
          // aquí borraba el mensaje justo después de mostrarlo. Solo se limpia `onFileSelected`;
          // el error se resetea naturalmente cuando `beforeAddFile` acepta un archivo válido.
          onFileSelected(null);
        }}
      />
      {extensionError && (
        <FieldError omitFinalPeriod>{extensionError}</FieldError>
      )}
    </div>
  );
}
