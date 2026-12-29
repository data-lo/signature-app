'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import {
  DialogFooter,
} from '@/components/ui/dialog';
import { FieldGroup } from '@/components/ui/field';
import { TextField } from '@/components/form/text-field';
import {
  createOrganizationSchema,
  type CreateOrganizationFormValues,
} from '../_schemas';
import { useCreateOrganization } from '../_hooks/useCreateOrganization';
import { Form } from '@/components/form/form';

/**
 * Formulario de alta de una organización.
 *
 * **No depende del plan de la cuenta activa.** Crear una organización está disponible para
 * cualquier usuario: la organización nace sin plan y, al crearla, se manda al usuario a Planes para
 * contratar el suyo (ver `useCreateOrganization`).
 *
 * El encabezado vive en el modal; el formulario contiene los campos y las acciones.
 *
 * @returns El formulario de alta.
 * @throws Nunca lanza: los errores de la petición los notifica `useCreateOrganization`.
 *
 * @example
 * ```tsx
 * <CreateOrganizationForm onClose={() => setOpen(false)} />
 * ```
 */
export default function CreateOrganizationForm({ onClose }: { onClose: () => void }) {
  const t = useTranslations('organization.create');
  const tc = useTranslations('common.actions');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateOrganizationFormValues>({
    resolver: zodResolver(createOrganizationSchema),
    mode: 'onSubmit',
    defaultValues: { name: '', organizationName: '' },
  });

  const createOrganizationMutation = useCreateOrganization();

  return (
        <Form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit((values) =>
            createOrganizationMutation.mutate(values, { onSuccess: onClose }),
          )}
        >
          <FieldGroup>
            <div className="grid gap-5">
              <TextField
                id="name"
                label={t('displayName')}
                placeholder={t('displayNamePlaceholder')}
                required
                showRequiredIndicator={false}
                error={errors.name}
                {...register('name')}
              />

              <TextField
                id="organizationName"
                label={t('legalName')}
                placeholder={t('legalNamePlaceholder')}
                required
                showRequiredIndicator={false}
                error={errors.organizationName}
                {...register('organizationName')}
              />
            </div>

          </FieldGroup>
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={createOrganizationMutation.isPending} onClick={onClose}>
                {tc('cancel')}
              </Button>
              <Button
                isLoading={createOrganizationMutation.isPending}
                loadingText={t('creating')}
                type="submit"
                fitLabel
              >
                {t('create')}
              </Button>
            </DialogFooter>
        </Form>
  );
}
