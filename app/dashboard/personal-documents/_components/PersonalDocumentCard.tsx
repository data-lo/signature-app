'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { PersonalDocumentConfig } from '../_config/personal-documents.config';
import DocumentDropzone from './DocumentDropzone';
import DocumentFilePreview from './DocumentFilePreview';

interface PersonalDocumentCardProps {
  config: PersonalDocumentConfig;
  /** URL prefirmada del documento ya guardado; `null` si todavía no se ha subido. */
  storedUrl: string | null;
  /** Archivo elegido en el dropzone y aún sin guardar. */
  pendingFile?: File | null;
  error?: string;
  /** Sin handler no se ofrece cargar un archivo (el documento ya está guardado). */
  onFileChange?: (file: File | null) => void;
  /** Sin handler no se ofrece eliminar (el documento todavía no existe en el servidor). */
  onDelete?: () => void;
  deleting?: boolean;
  /** Ícono que acompaña el título una vez que el documento está guardado. */
  storedTitleIcon?: React.ReactNode;
  /** Variante visual del botón para eliminar un documento guardado. */
  deleteVariant?: 'ghost' | 'destructive';
  /** Permite ocultar la acción para abrir el archivo guardado. */
  showOpen?: boolean;
  /** Marca el documento como no obligatorio en su título. */
  optional?: boolean;
}

/**
 * Tarjeta de un documento personal (INE o firma) con su previsualización siempre visible: antes
 * de guardar muestra el archivo elegido en el dropzone y después el ya almacenado. Concentrar
 * ambos estados en un mismo componente es lo que permite que las tres vistas de la sección
 * (sin documentos, incompleta y completa) se vean igual y solo cambien por lo que le falta a
 * cada documento.
 */
export default function PersonalDocumentCard({
  config,
  storedUrl,
  pendingFile = null,
  error,
  onFileChange,
  onDelete,
  deleting,
  storedTitleIcon,
  deleteVariant = 'ghost',
  showOpen = true,
  optional,
}: PersonalDocumentCardProps) {
  const t = useTranslations('personalDocuments.card');
  const tr = useTranslate();
  const isStored = storedUrl !== null;

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isStored &&
            (storedTitleIcon ?? (
              <CheckCircle2 className="size-4 text-emerald-500" />
            ))}
          {tr(config.label)}
          {optional && !isStored && (
            <span className="text-sm font-normal text-muted-foreground">
              {t('optional')}
            </span>
          )}
        </CardTitle>
        <CardDescription>
          {isStored ? t('stored') : tr(config.hint)}
        </CardDescription>

        {isStored && (
          <CardAction className="flex items-center gap-1">
            {showOpen && (
              <Button
                variant="ghost"
                size="sm"
                render={
                  <a
                    href={storedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <ExternalLink className="size-4" />
                {t('open')}
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant={deleteVariant}
                size="sm"
                className={
                  deleteVariant === 'ghost'
                    ? 'text-destructive hover:text-destructive'
                    : undefined
                }
                disabled={deleting}
                onClick={onDelete}
              >
                {t('delete')}
              </Button>
            )}
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <DocumentFilePreview
          source={storedUrl ?? pendingFile}
          label={tr(config.label)}
          emptyMessage={t('emptyPreview', { name: tr(config.possessiveName) })}
        />

        {!isStored && onFileChange && (
          // El nombre y las restricciones del documento ya están en la cabecera de la tarjeta:
          // el dropzone solo rotula la acción para no repetirlos.
          <DocumentDropzone
            id={config.inputId}
            label={t('selectFile')}
            accept={config.accept}
            file={pendingFile}
            error={error}
            onFileChange={onFileChange}
            maxFileSizeMB={config.maxFileSizeMB}
          />
        )}
      </CardContent>
    </Card>
  );
}
