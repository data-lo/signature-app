'use client';

import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { FormSection } from '@/components/form/form-section';
import { Separator } from '@/components/ui/separator';
import type { SectionState } from '../_interfaces/section-state.interface';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';
import RemindersEnabledField from './RemindersEnabledField';
import RequiresApprovalField from './RequiresApprovalField';
import SecurityCodeField from './SecurityCodeField';
import SignatureTypeField from './SignatureTypeField';

interface DocumentConfigurationSectionProps {
  state: SectionState;
  control: Control<CreateDocumentSignaturesFormValues>;
}

/**
 * Sección de configuración del envío: qué tipo de firma se exige, si el documento necesita
 * aprobación previa y si los firmantes reciben recordatorios diarios. Cada campo decide si aplica a la cuenta activa — la sección solo los agrupa y
 * les pasa el contexto que necesitan.
 *
 * Dos decisiones que **no** viven aquí, ambas por el mismo criterio (son sobre *quién* firma, no
 * sobre *cómo* se envía el documento) y ambas en `DocumentParticipantsSection`: "Incluirme como
 * firmante" y "Requiere firmas en orden".
 */
export default function DocumentConfigurationSection({
  state,
  control,
}: DocumentConfigurationSectionProps) {
  const t = useTranslations('documentCreate');

  return (
    <FormSection
      isEnabled={state.isEnabled}
      isLoading={state.isLoading}
      hasError={state.hasError}
      errorMessage={state.errorMessage}
      missingRequirementMessage={state.missingRequirementMessage}
      contentClassName="flex flex-col gap-6"
    >
      <SignatureTypeField control={control} />
      <Separator />
      <section aria-labelledby="send-options-title" className="flex flex-col gap-1 [&_[data-slot=checkbox]]:size-[18px] [&_[data-slot=checkbox]:not([data-checked])]:border-muted-foreground/70 [&_[data-slot=field][data-orientation=horizontal]]:gap-3">
        <h3 id="send-options-title" className="mb-2 text-sm font-semibold text-foreground">
          {t('sendOptions.title')}
        </h3>
        <SecurityCodeField control={control} />
        <RequiresApprovalField control={control} />
        <RemindersEnabledField control={control} />
      </section>
    </FormSection>
  );
}
