'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

/** Etiquetas internas de FilePond y de sus plugins de validación de tipo y tamaño. */
export interface FilePondLabels {
  labelIdle: string;
  labelInvalidField: string;
  labelFileWaitingForSize: string;
  labelFileSizeNotAvailable: string;
  labelFileLoading: string;
  labelFileLoadError: string;
  labelFileProcessing: string;
  labelFileProcessingComplete: string;
  labelFileProcessingAborted: string;
  labelFileProcessingError: string;
  labelFileProcessingRevertError: string;
  labelFileRemoveError: string;
  labelTapToCancel: string;
  labelTapToRetry: string;
  labelTapToUndo: string;
  labelButtonRemoveItem: string;
  labelButtonAbortItemLoad: string;
  labelButtonRetryItemLoad: string;
  labelButtonAbortItemProcessing: string;
  labelButtonUndoItemProcessing: string;
  labelButtonRetryItemProcessing: string;
  labelButtonProcessItem: string;
  labelMaxFileSizeExceeded: string;
  labelMaxFileSize: string;
  labelFileTypeNotAllowed: string;
  fileValidateTypeLabelExpectedTypes: string;
}

/**
 * Etiquetas de FilePond en el idioma de la interfaz.
 *
 * FilePond trae sus textos internos en inglés ("Loading", "Remove", "tap to undo"…) y no sabe
 * nada del idioma de la aplicación, así que cada `<FilePond>` las recibe de aquí y luego
 * sobrescribe las que su pantalla redacta a su manera (`labelIdle`, tipo no permitido…). Los
 * marcadores `{filesize}`, `{allButLastType}` y `{lastType}` los resuelve FilePond; en los JSON
 * van entre comillas simples para que ICU no los interprete.
 *
 * @returns Las etiquetas listas para esparcir como props de `<FilePond>`.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * const filePondLabels = useFilePondLabels();
 * <FilePond {...filePondLabels} labelIdle={t.markup('idle', { action: filePondAction })} />
 * ```
 */
/**
 * Convierte la etiqueta `<action>` de un mensaje de FilePond en el `<span>` que FilePond
 * pinta como enlace para abrir el selector de archivos.
 *
 * El HTML no puede ir tal cual en los JSON: ICU no admite atributos en etiquetas y, si el
 * mensaje lleva argumentos, next-intl falla y muestra la clave cruda. Se usa con `t.markup`.
 *
 * @param chunks - Texto que quedó dentro de `<action>…</action>`, ya traducido.
 * @returns El `<span class="filepond--label-action">` con ese texto.
 * @throws Nunca lanza.
 * @example
 * ```tsx
 * <FilePond labelIdle={t.markup('idle', { action: filePondAction })} />
 * ```
 */
export function filePondAction(chunks: string): string {
  return `<span class="filepond--label-action">${chunks}</span>`;
}

export function useFilePondLabels(): FilePondLabels {
  const t = useTranslations('common.filePond');

  return useMemo(
    () => ({
      labelIdle: t.markup('idle', { action: filePondAction }),
      labelInvalidField: t('invalidField'),
      labelFileWaitingForSize: t('waitingForSize'),
      labelFileSizeNotAvailable: t('sizeNotAvailable'),
      labelFileLoading: t('loading'),
      labelFileLoadError: t('loadError'),
      labelFileProcessing: t('processing'),
      labelFileProcessingComplete: t('processingComplete'),
      labelFileProcessingAborted: t('processingAborted'),
      labelFileProcessingError: t('processingError'),
      labelFileProcessingRevertError: t('revertError'),
      labelFileRemoveError: t('removeError'),
      labelTapToCancel: t('tapToCancel'),
      labelTapToRetry: t('tapToRetry'),
      labelTapToUndo: t('tapToUndo'),
      labelButtonRemoveItem: t('remove'),
      labelButtonAbortItemLoad: t('abort'),
      labelButtonRetryItemLoad: t('retry'),
      labelButtonAbortItemProcessing: t('cancel'),
      labelButtonUndoItemProcessing: t('undo'),
      labelButtonRetryItemProcessing: t('retry'),
      labelButtonProcessItem: t('upload'),
      labelMaxFileSizeExceeded: t('maxFileSizeExceeded'),
      labelMaxFileSize: t('maxFileSize'),
      labelFileTypeNotAllowed: t('typeNotAllowed'),
      fileValidateTypeLabelExpectedTypes: t('expectedTypes'),
    }),
    [t],
  );
}
