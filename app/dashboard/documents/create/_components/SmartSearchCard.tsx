'use client';

import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';
import { useController, type Control } from 'react-hook-form';
import { Switch } from '@/components/ui/switch';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

export const SMART_SEARCH_UNAVAILABLE_MESSAGE: MessageKey = 'documentCreate.smartSearch.unavailable';

export default function SmartSearchCard({ control, isAvailable = true }: {
  control: Control<CreateDocumentSignaturesFormValues>;
  isAvailable?: boolean;
}) {
  const t = useTranslations('documentCreate');
  const { field } = useController({ control, name: 'isIndexable' });

  return (
    <section role="group" aria-labelledby="smart-search-card-title" data-slot="smart-search-card" className="rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Sparkles className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-4">
            <h3 id="smart-search-card-title" className="font-semibold text-foreground">{t('smartSearch.title')}</h3>
            {isAvailable && <Switch id="isIndexable" name={field.name} checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} aria-label={t('smartSearch.checkbox')} aria-describedby="smart-search-description" />}
          </div>
          <p id="smart-search-description" className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(isAvailable ? 'smartSearch.description' : 'smartSearch.unavailable')}</p>
        </div>
      </div>
    </section>
  );
}
