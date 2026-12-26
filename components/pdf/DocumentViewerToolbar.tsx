'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { ArrowRightToLine, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { parsePageInput, type PdfViewerToolbarProps } from '@/components/pdf/PdfViewerToolbar';

interface DocumentViewerToolbarProps extends PdfViewerToolbarProps {
  fileName?: string;
}

/** Barra compartida de navegación y zoom para los visores de documentos. */
export default function DocumentViewerToolbar({ fileName, currentPage, pageCount, onPageChange, zoom, canZoomIn, canZoomOut, isFitWidth, onZoomIn, onZoomOut, onFitWidth }: DocumentViewerToolbarProps) {
  const t = useTranslations('common.pdf');
  const loaded = pageCount !== null;
  const [draft, setDraft] = useState(String(currentPage));
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) setDraft(String(currentPage));
  }, [currentPage, isEditing]);

  function commitDraft() {
    setIsEditing(false);
    const page = loaded ? parsePageInput(draft, pageCount) : null;
    if (page !== null && page !== currentPage) onPageChange(page);
    setDraft(String(page ?? currentPage));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsEditing(false);
      setDraft(String(currentPage));
    }
  }

  return (
    <div role="toolbar" aria-label={t('controls')} className="@container/pdf-toolbar shrink-0 border-b border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 @min-[720px]/pdf-toolbar:grid @min-[720px]/pdf-toolbar:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:px-5">
        <p className="w-full min-w-0 truncate text-sm font-medium text-foreground @min-[720px]/pdf-toolbar:w-auto sm:text-base" title={fileName}>{fileName || t('region')}</p>
        <div className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
          <Button iconOnly type="button" variant="ghost" size="sm" focusableWhenDisabled aria-label={t('previousPage')} disabled={!loaded || currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}><ChevronLeft aria-hidden /></Button>
          <input
            aria-label={t('currentPage')}
            inputMode="numeric"
            autoComplete="off"
            className="h-9 w-14 rounded-xl border-0 bg-muted px-1 text-center text-sm font-semibold text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-base"
            value={loaded ? draft : ''}
            disabled={!loaded}
            onFocus={(event) => { setIsEditing(true); event.currentTarget.select(); }}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => { if (isEditing) commitDraft(); }}
            onKeyDown={handleKeyDown}
          />
          <span className="whitespace-nowrap text-sm tabular-nums sm:text-base"><span className="mr-1 text-muted-foreground/60" aria-hidden>/</span> {pageCount ?? '–'}</span>
          <Button iconOnly type="button" variant="ghost" size="sm" focusableWhenDisabled aria-label={t('nextPage')} disabled={!loaded || currentPage >= pageCount} onClick={() => onPageChange(currentPage + 1)}><ChevronRight aria-hidden /></Button>
          <span aria-hidden className="mx-1 h-5 w-px bg-border" />
          <Button iconOnly type="button" variant="ghost" size="sm" aria-label={t('lastPage')} title={t('lastPage')} disabled={!loaded || currentPage >= pageCount} onClick={() => { if (loaded) onPageChange(pageCount); }}><ArrowRightToLine aria-hidden /></Button>
        </div>
        <div className="ml-auto flex shrink-0 items-center justify-end gap-2 text-muted-foreground">
          <Button iconOnly type="button" variant="ghost" size="sm" aria-label={t('zoomOut')} disabled={!loaded || !canZoomOut} onClick={onZoomOut}><Minus aria-hidden /></Button>
          <Button size="sm" variant="ghost" type="button" aria-label={t('fitWidth')} title={t('fitWidth')} disabled={!loaded || isFitWidth} className="min-w-12 tabular-nums" onClick={onFitWidth}>{Math.round(zoom * 100)}%</Button>
          <Button iconOnly type="button" variant="ghost" size="sm" aria-label={t('zoomIn')} disabled={!loaded || !canZoomIn} onClick={onZoomIn}><Plus aria-hidden /></Button>
        </div>
      </div>
    </div>
  );
}
