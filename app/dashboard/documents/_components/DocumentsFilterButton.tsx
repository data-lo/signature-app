'use client';

import { useTranslations } from 'next-intl';
import { useTranslate } from '@/lib/i18n/use-translate';
import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import DocumentsFilterPanel from './DocumentsFilterPanel';
import { activeFilterChips, type DocumentsFilters } from '../_config/filters';

interface DocumentsFilterButtonProps {
  filters: DocumentsFilters;
  onChange: (filters: DocumentsFilters) => void;
}

/**
 * Acceso a los filtros, con la cuenta de los que están puestos.
 *
 * El popover NO se cierra al elegir: los filtros se acumulan y cerrarlo tras cada selección
 * obligaría a reabrirlo para poner el siguiente. Antes se cerraba porque había un botón "Aplicar"
 * que marcaba el final de la edición; sin él, el final lo decide quien filtra.
 *
 * La cuenta sale de los mismos chips que se pintan fuera, así que el número del botón y los chips
 * de abajo nunca pueden discrepar.
 */
export default function DocumentsFilterButton({
  filters,
  onChange,
}: DocumentsFilterButtonProps) {
  const t = useTranslations('documents.filters');
  const translateKey = useTranslate();
  const [open, setOpen] = useState(false);
  const activeCount = activeFilterChips(filters, translateKey).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" className="relative h-12 gap-2 rounded-lg border-border bg-card px-4 text-base text-primary">
            <SlidersHorizontal />
            {t('button')}
            {activeCount > 0 && (
              <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                {activeCount}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent className="w-96" align="end">
        <DocumentsFilterPanel filters={filters} onChange={onChange} />
      </PopoverContent>
    </Popover>
  );
}
