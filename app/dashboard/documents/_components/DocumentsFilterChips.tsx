'use client';

import { useTranslations } from 'next-intl';
import { useTranslate } from '@/lib/i18n/use-translate';
import { X } from 'lucide-react';
import { activeFilterChips, DEFAULT_DOCUMENTS_FILTERS, type DocumentsFilters } from '../_config/filters';

interface DocumentsFilterChipsProps {
  filters: DocumentsFilters;
  onChange: (filters: DocumentsFilters) => void;
}

/**
 * Los filtros puestos, a la vista y removibles de uno en uno.
 *
 * Existen porque la lista dejó de estar segmentada: cuando el recorte era la pantalla, bastaba
 * mirar el sidebar para saber qué se estaba viendo. Ahora todo ocurre en la misma vista, y sin
 * esto un resultado vacío no distingue "no hay documentos" de "quedó un filtro puesto de hace
 * diez minutos" — que es la manera más fácil de creer que un documento se perdió.
 *
 * Quitar un chip aplica el cambio de inmediato, como ponerlo: no hay estado intermedio que
 * confirmar.
 */
export default function DocumentsFilterChips({
  filters,
  onChange,
}: DocumentsFilterChipsProps) {
  const t = useTranslations('documents.filters');
  const translateKey = useTranslate();
  const chips = activeFilterChips(filters, translateKey);

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border bg-[#f8f9fb] px-4 py-3 sm:px-5 dark:bg-muted/30">
      <span className="mr-1 text-sm text-muted-foreground">{t('active')}</span>
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-2 rounded-md border border-[#dbe3f0] bg-[#f1f5fb] py-1.5 pr-2 pl-3 text-sm font-medium text-[#304f8c] dark:border-border dark:bg-primary/15 dark:text-blue-200"
        >
          {chip.label}
          <button
            type="button"
            className="inline-flex size-4 items-center justify-center rounded-sm text-current opacity-60 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('removeChip', { label: chip.label })}
            onClick={() => onChange(chip.remove(filters))}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </span>
      ))}
      <button
        type="button"
        className="rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onChange({ ...DEFAULT_DOCUMENTS_FILTERS, search: filters.search, view: filters.view })}
      >
        {t('clearAll')}
      </button>
    </div>
  );
}
