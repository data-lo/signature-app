'use client';

import { useTranslations } from 'next-intl';
import { useController, useWatch, type Control } from 'react-hook-form';
import { FormToggleShell, fieldDescriptionId } from '@/components/form/form-field';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

export default function SecurityCodeField({
  control,
}: {
  control: Control<CreateDocumentSignaturesFormValues>;
}) {
  const t = useTranslations('documentCreate.twoFactor');
  const signatureType = useWatch({ control, name: 'signatureType' });
  const { field } = useController({ control, name: 'requiresTwoFactorAuth' });
  const mandatory = signatureType === 'SIMPLE';
  const id = 'requiresTwoFactorAuth';

  return (
    <FormToggleShell
      id={id}
      label={
        <span className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span>{t('label')}</span>
          {mandatory && <Badge aria-hidden="true" variant="secondary" className="rounded-full px-2.5 text-[11px]">{t('mandatory')}</Badge>}
        </span>
      }
      description={t(mandatory ? 'mandatoryHelp' : 'help')}
      className={cn('-mx-2 gap-1 rounded-xl p-2 [&>[data-slot=field-description]]:pl-[30px]', mandatory ? 'bg-muted/50' : 'hover:bg-muted/40')}
    >
      <Checkbox
        id={id}
        name={field.name}
        checked={mandatory || (!!signatureType && field.value === true)}
        disabled={mandatory || !signatureType}
        onCheckedChange={field.onChange}
        onBlur={field.onBlur}
        aria-describedby={fieldDescriptionId(id)}
        className={cn(mandatory && 'data-disabled:cursor-not-allowed data-disabled:opacity-100 data-disabled:data-checked:border-primary/30 data-disabled:data-checked:bg-primary/10 data-disabled:data-checked:text-primary')}
      />
    </FormToggleShell>
  );
}
