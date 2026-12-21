'use client';

import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { FieldError } from '@/components/ui/field';
import type { SectionState } from '../_interfaces/section-state.interface';

// react-pdf necesita el DOM (canvas) — igual que PdfPreview, se carga solo en cliente.
const SignaturePlacementField = dynamic(
  () => import('./SignaturePlacementField'),
  { ssr: false },
);

interface DocumentSignaturePlacementSectionProps {
  state: SectionState;
  file: File | null;
  /** Páginas del PDF ya renderizado. */
  onPageCountChange?: (pageCount: number) => void;
  editable?: boolean;
}

/**
 * Sección de ubicación de firmas: la única con un requisito previo duro — las firmas se colocan
 * arrastrándolas sobre el PDF renderizado, así que sin un archivo completamente cargado no hay
 * nada sobre lo que trabajar (ver `_section-rules.ts`).
 *
 * A diferencia del resto, no usa `FormSection`: sus estados (cargando, requisito faltante,
 * error) tienen que dibujarse dentro de la tarjeta que contiene la vista previa.
 */
export default function DocumentSignaturePlacementSection({
  state,
  file,
  onPageCountChange,
  editable = true,
}: DocumentSignaturePlacementSectionProps) {
  const t = useTranslations('documentCreate');
  return (
    <section
      data-slot="form-section"
      aria-busy={state.isLoading || undefined}
      aria-disabled={!state.isEnabled || undefined}
    >
      <Card className={`${state.isEnabled && file ? 'h-[70dvh] min-h-[460px]' : 'h-48'} overflow-hidden p-0 @min-[960px]/document-create:h-[calc(100dvh-6rem)] @min-[960px]/document-create:min-h-[680px]`}>
        <CardContent className="h-full p-0">
          {state.isLoading ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              {t('placement.loadingDocument')}
            </div>
          ) : state.hasError && state.errorMessage ? (
            <div className="flex h-full items-center justify-center p-6">
              <FieldError>{state.errorMessage}</FieldError>
            </div>
          ) : state.isEnabled && file ? (
            <SignaturePlacementField
              file={file}
              onPageCountChange={onPageCountChange}
              editable={editable}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-muted-foreground">
              <h2 className="text-base font-semibold text-foreground">{t('placement.previewTitle')}</h2>
              <p><em>{state.missingRequirementMessage}</em></p>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
