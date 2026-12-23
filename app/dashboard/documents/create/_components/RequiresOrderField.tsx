'use client';

import { useTranslations } from 'next-intl';
import { useController, type Control } from 'react-hook-form';
import { GripVertical, Info } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

interface RequiresOrderFieldProps {
  control: Control<CreateDocumentSignaturesFormValues>;
  disabled?: boolean;
}

/**
 * Configura el orden de firma sin descartar la preferencia cuando se oculta la tarjeta.
 */
export default function RequiresOrderField({
  control,
  disabled = false,
}: RequiresOrderFieldProps) {
  const t = useTranslations('documentCreate');
  const { field } = useController({ control, name: 'requiresOrder' });
  const enabled = field.value === true;

  return (
    <div className="border-b border-border bg-muted/40">
      <div className="flex items-center justify-between gap-4 px-4 py-4">
        <div className="min-w-0 flex-1">
          <Label htmlFor="requiresOrder" className="cursor-pointer font-semibold leading-snug text-foreground">
            {t('participants.orderQuestion')}
          </Label>
          <p id="requiresOrder-description" className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t(enabled ? 'participants.orderEnabledDescription' : 'participants.orderDescription')}
          </p>
        </div>
        <Switch
          id="requiresOrder"
          name={field.name}
          checked={enabled}
          disabled={disabled}
          onCheckedChange={field.onChange}
          onBlur={field.onBlur}
          aria-describedby={enabled ? 'requiresOrder-description requiresOrder-warning' : 'requiresOrder-description'}
          className="origin-right scale-125"
        />
      </div>
      {enabled && (
        <div className="flex items-start gap-2 border-t border-border bg-primary/5 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <p id="requiresOrder-warning">
            {t.rich('participants.orderWarning', {
              grip: (chunks) => <span className="inline-flex align-middle"><GripVertical aria-hidden="true" className="size-3.5" /><span className="sr-only">{chunks}</span></span>,
            })}
          </p>
        </div>
      )}
    </div>
  );
}
