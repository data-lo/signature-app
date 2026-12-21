'use client';

import { ChevronLeft, ChevronRight, File, Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { PdfViewerToolbarProps } from '@/components/pdf/PdfViewerToolbar';
import type { PlacedBoxView } from './SignaturePageDropZone';

interface SignaturePlacementToolbarProps extends PdfViewerToolbarProps {
  fileName: string;
  boxesByPage: Map<number, PlacedBoxView[]>;
}

/** El visor de ubicación muestra las páginas con sus respectivos conteos de firmas. */
export default function SignaturePlacementToolbar({ fileName, boxesByPage, currentPage, pageCount, onPageChange, zoom, canZoomIn, canZoomOut, isFitWidth, onZoomIn, onZoomOut, onFitWidth }: SignaturePlacementToolbarProps) {
  const t = useTranslations('documentCreate.placement');
  const pdf = useTranslations('common.pdf');
  const loaded = pageCount !== null;
  const count = boxesByPage.get(currentPage)?.length ?? 0;

  return (
    <div role="toolbar" aria-label={pdf('controls')} className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3">
      <div className="flex min-w-0 flex-1 basis-40 items-center gap-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><File aria-hidden className="size-5" /></div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground" title={fileName}>{fileName}</p>
          {loaded && <p className="text-xs text-muted-foreground">{t('signaturesOnPage', { count, page: currentPage })}</p>}
        </div>
      </div>
      <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
        <Button type="button" variant="ghost" size="icon-sm" aria-label={pdf('previousPage')} disabled={!loaded || currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}><ChevronLeft aria-hidden /></Button>
        <span className="text-xs text-foreground">{t('pageLabel')}</span>
        <select
          aria-label={pdf('currentPage')}
          className="h-7 max-w-24 rounded-md border border-border bg-muted/40 px-1 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          disabled={!loaded}
          value={loaded ? currentPage : ''}
          onChange={(event) => onPageChange(Number(event.target.value))}
        >
          {!loaded && <option value="">–</option>}
          {Array.from({ length: pageCount ?? 0 }, (_, index) => {
            const page = index + 1;
            const signatures = boxesByPage.get(page)?.length ?? 0;
            return <option key={page} value={page}>{page}{signatures ? ` (${signatures})` : ''}</option>;
          })}
        </select>
        <span className="text-xs whitespace-nowrap text-muted-foreground">{pdf('ofPages', { pageCount: pageCount ?? '–' })}</span>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={pdf('nextPage')} disabled={!loaded || currentPage >= pageCount} onClick={() => onPageChange(currentPage + 1)}><ChevronRight aria-hidden /></Button>
      </div>
      <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
        <Button type="button" variant="ghost" size="icon-sm" aria-label={pdf('zoomOut')} disabled={!loaded || !canZoomOut} onClick={onZoomOut}><Minus aria-hidden /></Button>
        <button type="button" aria-label={pdf('fitWidth')} title={pdf('fitWidth')} disabled={!loaded || isFitWidth} className="min-w-12 rounded px-1 py-1 text-center text-sm tabular-nums text-foreground enabled:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" onClick={onFitWidth}>{Math.round(zoom * 100)}%</button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={pdf('zoomIn')} disabled={!loaded || !canZoomIn} onClick={onZoomIn}><Plus aria-hidden /></Button>
      </div>
    </div>
  );
}
