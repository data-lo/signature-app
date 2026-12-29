'use client';

import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { FormCheckbox } from '@/components/form/form-checkbox';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

interface RemindersEnabledFieldProps {
  control: Control<CreateDocumentSignaturesFormValues>;
}

/**
 * Casilla "Enviar recordatorios diarios", con su ayuda siempre visible.
 *
 * Arranca desmarcada (ver `CREATE_DOCUMENT_DEFAULT_VALUES`) y no depende de la Búsqueda
 * Inteligente: se muestra y se envía aunque la organización tenga apagada la indexación. Vive en
 * "Configurar firma" porque cambia cómo se gestiona la solicitud con los firmantes.
 *
 * Accesibilidad: el control es un `role="checkbox"` que se alterna con Espacio y al pulsar su
 * etiqueta; `FormCheckbox` enlaza la ayuda con `aria-describedby`, así que el lector de pantalla
 * anuncia nombre, estado y ayuda.
 *
 * @param props - Control del formulario de creación de documento.
 * @returns La casilla de `remindersEnabled` con su texto de ayuda.
 * @throws Nunca.
 *
 * @example
 * ```tsx
 * <RemindersEnabledField control={createDocumentForm.form.control} />
 * ```
 */
export default function RemindersEnabledField({
  control,
}: RemindersEnabledFieldProps) {
  const t = useTranslations('documentCreate');
  return (
    <FormCheckbox
      control={control}
      name="remindersEnabled"
      id="remindersEnabled"
      label={t('reminders.label')}
      description={t('reminders.help')}
      className="-mx-2 gap-1 rounded-xl p-2 transition-colors hover:bg-muted/40 [&>[data-slot=field-description]]:pl-[30px]"
    />
  );
}
