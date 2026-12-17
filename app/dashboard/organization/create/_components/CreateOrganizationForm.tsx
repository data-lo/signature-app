'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Info, Loader2, Plus } from 'lucide-react';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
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
 * contratar el suyo (ver `useCreateOrganization`). El botón sólo espera a que los datos sean
 * válidos y a que termine la petición.
 *
 * El título de la pantalla vive en la página; aquí la tarjeta agrupa los campos bajo "Datos de la
 * organización", con ayuda contextual y el rótulo "Obligatorio" en cada uno, y deja el aviso de
 * las dos cuentas en el pie.
 *
 * @returns La tarjeta con el formulario de alta.
 * @throws Nunca lanza: los errores de la petición los notifica `useCreateOrganization`.
 *
 * @example
 * ```tsx
 * <CreateOrganizationForm />
 * ```
 */
export default function CreateOrganizationForm() {
  const t = useTranslations('organization.create');
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<CreateOrganizationFormValues>({
    resolver: zodResolver(createOrganizationSchema),
    mode: 'onChange',
  });

  const createOrganizationMutation = useCreateOrganization();

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>
          {t('description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form
          onSubmit={handleSubmit((values) =>
            createOrganizationMutation.mutate(values),
          )}
        >
          <FieldGroup>
            <TextField
              id="name"
              label={t('displayName')}
              placeholder={t('displayNamePlaceholder')}
              description={t('displayNameDescription')}
              required
              error={errors.name}
              {...register('name')}
            />

            <TextField
              id="organizationName"
              label={t('legalName')}
              placeholder={t('legalNamePlaceholder')}
              description={t('legalNameDescription')}
              required
              error={errors.organizationName}
              {...register('organizationName')}
            />

            <div className="flex sm:justify-end">
              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={!isValid || createOrganizationMutation.isPending}
              >
                {createOrganizationMutation.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden />
                ) : (
                  <Plus aria-hidden />
                )}
                {createOrganizationMutation.isPending
                  ? t('creating')
                  : t('create')}
              </Button>
            </div>
          </FieldGroup>
        </Form>
      </CardContent>
      {/**
       * El aviso de las dos cuentas va al pie y no en la descripción: no es parte de lo que hay
       * que llenar, sino de lo que pasa después del alta.
       */}
      <CardFooter className="items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>
          {t('switchHint')}
        </p>
      </CardFooter>
    </Card>
  );
}
