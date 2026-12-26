'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { MultiSelect } from '@/components/ui/multi-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DocumentStatus } from '@/lib/enums/document';
import { findDocumentPeriod, periodDates, type DocumentPeriod } from '../_config/periods';
import {
  DEFAULT_DOCUMENTS_FILTERS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_STATUS_OPTIONS,
  type DocumentsFilters,
} from '../_config/filters';

interface DocumentsFilterPanelProps {
  filters: DocumentsFilters;
  /** Se llama en CADA cambio: el panel no acumula borrador ni tiene botón de aplicar. */
  onChange: (filters: DocumentsFilters) => void;
  onClose: () => void;
}

type Period = 'all' | DocumentPeriod | 'custom';

function FilterLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}

/**
 * Los filtros del listado unificado.
 *
 * Cada selección actualiza la lista de inmediato; "Ver" cierra el panel.
 *
 * La búsqueda libre NO está aquí: vive en la barra de la pantalla, porque es lo que la gente usa
 * primero y esconderla tras un popover la volvería un filtro más.
 */
export default function DocumentsFilterPanel({
  filters,
  onChange,
  onClose,
}: DocumentsFilterPanelProps) {
  const t = useTranslations();
  const createdId = useId();
  const archivedId = useId();
  const selectedPeriod: Period = !filters.createdFrom && !filters.createdTo
    ? 'all'
    : filters.createdPeriod ?? findDocumentPeriod(filters.createdFrom, filters.createdTo) ?? 'custom';
  const periodOptions = [
    { value: 'all', label: t('documents.filters.allDates') },
    { value: 'sevenDays', label: t('documents.filters.lastSevenDays') },
    { value: 'thirtyDays', label: t('documents.filters.lastThirtyDays') },
    { value: 'thisMonth', label: t('documents.filters.thisMonth') },
    { value: 'custom', label: t('documents.filters.customDates') },
  ];
  function update<K extends keyof DocumentsFilters>(
    key: K,
    value: DocumentsFilters[K],
  ) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="flex max-h-[min(80vh,42rem)] flex-col">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h3 className="text-base font-semibold text-foreground">{t('documents.filters.title')}</h3>
        <button type="button" onClick={onClose} aria-label={t('common.ui.close')} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-5 py-5">
      <div>
        <FilterLabel>{t('documents.filters.statusHeading')}</FilterLabel>
        <MultiSelect
          aria-label={t('documents.filters.status')}
          placeholder={t('documents.filters.selectStatuses')}
          className="w-full data-[size=default]:min-h-11"
          options={DOCUMENT_STATUS_OPTIONS.map((status) => ({
            value: status,
            label: t(DOCUMENT_STATUS_LABELS[status]),
          }))}
          value={filters.statuses}
          onValueChange={(statuses) => update('statuses', statuses as DocumentStatus[])}
        />
      </div>

      <div>
        <FilterLabel>{t('documents.filters.periodHeading')}</FilterLabel>
        <Select
          items={periodOptions}
          value={selectedPeriod}
          onValueChange={(period: Period | null) => {
            if (period === 'all') onChange({ ...filters, createdFrom: '', createdTo: '', createdPeriod: undefined });
            else if (period && period !== 'custom') onChange({ ...filters, ...periodDates(period), createdPeriod: period });
          }}
        >
          <SelectTrigger className="w-full data-[size=default]:h-11" aria-label={t('documents.filters.period')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {periodOptions.filter((option) => option.value !== 'custom').map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="border-t border-border pt-5">
        <FilterLabel>{t('documents.filters.show')}</FilterLabel>
        <div className="flex flex-col gap-4 pt-1">
          <div className="flex items-start gap-3">
            <Checkbox id={createdId} className="mt-0.5" checked={filters.createdByMe} onCheckedChange={(checked) => update('createdByMe', checked)} aria-describedby={`${createdId}-description`} />
            <div className="flex flex-col gap-1">
              <label htmlFor={createdId} className="cursor-pointer text-sm font-medium text-foreground">{t('documents.filters.onlyCreatedByMe')}</label>
              <p id={`${createdId}-description`} className="text-sm text-muted-foreground">{t('documents.filters.onlyCreatedByMeDescription')}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Checkbox id={archivedId} className="mt-0.5" checked={filters.archived} onCheckedChange={(checked) => update('archived', checked)} aria-describedby={`${archivedId}-description`} />
            <div className="flex flex-col gap-1">
              <label htmlFor={archivedId} className="cursor-pointer text-sm font-medium text-foreground">{t('documents.filters.onlyArchived')}</label>
              <p id={`${archivedId}-description`} className="text-sm text-muted-foreground">{t('documents.filters.onlyArchivedDescription')}</p>
            </div>
          </div>
        </div>
      </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4">
        <Button type="button" variant="ghost" onClick={() => onChange({ ...DEFAULT_DOCUMENTS_FILTERS, search: filters.search, view: filters.view })}>
          {t('documents.filters.reset')}
        </Button>
        <Button type="button" onClick={onClose}>{t('documents.filters.viewResults')}</Button>
      </div>
    </div>
  );
}
