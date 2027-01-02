'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MoveHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface PdfViewerToolbarProps {
  /** Hoja actual (desde 1). */
  currentPage: number;
  /** Total de hojas, o `null` mientras el documento carga: los controles quedan deshabilitados. */
  pageCount: number | null;
  onPageChange: (pageNumber: number) => void;
  /** Zoom relativo al ancho ajustado (1 = 100 %). */
  zoom: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  isFitWidth: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitWidth: () => void;
}

/**
 * Interpreta lo que el usuario escribió en el campo de página.
 *
 * @param value - Texto del campo.
 * @param pageCount - Total de hojas.
 * @returns El número de hoja si es un entero dentro de rango; si no, `null`.
 *
 * @example
 * ```ts
 * parsePageInput(' 3 ', 5); // 3
 * parsePageInput('7', 5); // null
 * ```
 */
export function parsePageInput(
  value: string,
  pageCount: number,
): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const pageNumber = Number(trimmed);
  return pageNumber >= 1 && pageNumber <= pageCount ? pageNumber : null;
}

/**
 * Barra de página y zoom del visor de PDF: hoja actual/total con campo para saltar a una hoja,
 * anterior/siguiente, alejar/acercar con el porcentaje y "ajustar al ancho".
 *
 * Es sólo presentación: el estado vive en `usePdfViewerControls`. Todos los botones tienen nombre
 * accesible y se usan con teclado; el campo de página salta con Enter o al salir de él, y Escape
 * descarta lo escrito. Un número fuera de rango no navega: el campo vuelve a la hoja actual.
 *
 * @param props - Ver `PdfViewerToolbarProps`.
 * @returns La barra, con desplazamiento horizontal propio si no cabe en pantallas angostas.
 *
 * @example
 * ```tsx
 * <PdfViewerToolbar currentPage={2} pageCount={5} onPageChange={goToPage} zoom={1}
 *   canZoomIn canZoomOut isFitWidth onZoomIn={zoomIn} onZoomOut={zoomOut} onFitWidth={fit} />
 * ```
 */
export default function PdfViewerToolbar({
  currentPage,
  pageCount,
  onPageChange,
  zoom,
  canZoomIn,
  canZoomOut,
  isFitWidth,
  onZoomIn,
  onZoomOut,
  onFitWidth,
}: PdfViewerToolbarProps) {
  const t = useTranslations('common.pdf');
  const pageInputId = useId();
  const isLoaded = pageCount !== null;
  const [draft, setDraft] = useState(String(currentPage));
  const [isEditing, setIsEditing] = useState(false);

  // Mientras el usuario escribe, el scroll no le pisa el campo.
  useEffect(() => {
    if (!isEditing) setDraft(String(currentPage));
  }, [currentPage, isEditing]);

  const commitDraft = () => {
    setIsEditing(false);
    const pageNumber = isLoaded ? parsePageInput(draft, pageCount) : null;
    if (pageNumber !== null && pageNumber !== currentPage) {
      onPageChange(pageNumber);
    }
    setDraft(String(pageNumber ?? currentPage));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsEditing(false);
      setDraft(String(currentPage));
    }
  };

  return (
    <div
      role="toolbar"
      aria-label={t('controls')}
      className="flex shrink-0 items-center justify-between gap-3 overflow-x-auto border-b border-border bg-background px-2 py-1.5"
    >
      <div className="flex items-center gap-1">
        <Button
          iconOnly
          type="button"
          variant="ghost"
          size="sm"
          focusableWhenDisabled
          aria-label={t('previousPage')}
          disabled={!isLoaded || currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <label htmlFor={pageInputId} className="sr-only">
          {t('currentPage')}
        </label>
        <Input
          id={pageInputId}
          inputMode="numeric"
          autoComplete="off"
          className="h-7 w-12 px-1 text-center tabular-nums"
          value={isLoaded ? draft : ''}
          disabled={!isLoaded}
          onFocus={(event) => {
            setIsEditing(true);
            event.currentTarget.select();
          }}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (isEditing) commitDraft();
          }}
          onKeyDown={handleKeyDown}
        />
        <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
          {t('ofPages', { pageCount: pageCount ?? '–' })}
        </span>
        <Button
          iconOnly
          type="button"
          variant="ghost"
          size="sm"
          focusableWhenDisabled
          aria-label={t('nextPage')}
          disabled={!isLoaded || currentPage >= pageCount}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>

      <div className="flex items-center gap-1">
        <Button
          iconOnly
          type="button"
          variant="ghost"
          size="sm"
          focusableWhenDisabled
          aria-label={t('zoomOut')}
          disabled={!isLoaded || !canZoomOut}
          onClick={onZoomOut}
        >
          <ZoomOut aria-hidden />
        </Button>
        <output
          aria-label={t('zoomLevel')}
          aria-live="polite"
          className="w-12 text-center text-sm text-muted-foreground tabular-nums"
        >
          {Math.round(zoom * 100)}%
        </output>
        <Button
          iconOnly
          type="button"
          variant="ghost"
          size="sm"
          focusableWhenDisabled
          aria-label={t('zoomIn')}
          disabled={!isLoaded || !canZoomIn}
          onClick={onZoomIn}
        >
          <ZoomIn aria-hidden />
        </Button>
        <Button
          iconOnly
          type="button"
          variant="ghost"
          size="sm"
          focusableWhenDisabled
          aria-label={t('fitWidth')}
          title={t('fitWidth')}
          disabled={!isLoaded || isFitWidth}
          onClick={onFitWidth}
        >
          <MoveHorizontal aria-hidden />
        </Button>
      </div>
    </div>
  );
}
