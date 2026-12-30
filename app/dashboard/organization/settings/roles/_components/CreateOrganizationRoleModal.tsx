'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { TextField } from '@/components/form/text-field';
import { Form } from '@/components/form/form';
import type { RolePermission } from '@/lib/api/organization-roles';
import { useCreateOrganizationRole } from '../_hooks/useCreateOrganizationRole';
import {
  saveOrganizationRoleSchema,
  type SaveOrganizationRoleFormValues,
} from '../_schemas';
import PermissionCheckboxList from './PermissionCheckboxList';
import { ROLE_DIALOG_CLASSES } from './role-dialog-layout';

interface CreateOrganizationRoleModalProps {
  organizationId: string;
  /** Catálogo estático completo, tomado de un rol que ya lo trae entero (ver ADMIN). */
  availablePermissions: RolePermission[];
}

export default function CreateOrganizationRoleModal({
  organizationId,
  availablePermissions,
}: CreateOrganizationRoleModalProps) {
  const t = useTranslations('organization.roles');
  const tc = useTranslations('common.actions');
  const [open, setOpen] = useState(false);
  const createRoleMutation = useCreateOrganizationRole(organizationId);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isValid },
  } = useForm<SaveOrganizationRoleFormValues>({
    resolver: zodResolver(saveOrganizationRoleSchema),
    mode: 'onChange',
    defaultValues: { name: '', permissionKeys: [] },
  });

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      reset();
    }
  }

  function onSubmit(values: SaveOrganizationRoleFormValues) {
    createRoleMutation.mutate(values, {
      onSuccess: () => handleOpenChange(false),
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" />
        {t('create')}
      </DialogTrigger>
      <DialogContent className={ROLE_DIALOG_CLASSES.content}>
        <DialogHeader className={ROLE_DIALOG_CLASSES.header}>
          <DialogTitle>{t('createTitle')}</DialogTitle>
          <DialogDescription>
            {t('createDescription')}
          </DialogDescription>
        </DialogHeader>

        <Form onSubmit={handleSubmit(onSubmit)} className={ROLE_DIALOG_CLASSES.form}>
          <div data-slot="role-dialog-body" className={ROLE_DIALOG_CLASSES.body}>
            <FieldGroup>
              <TextField
                id="role-name"
                label={t('name')}
                placeholder={t('namePlaceholder')}
                error={errors.name}
                {...register('name')}
              />

              <Field>
                <FieldLabel>{t('permissions')}</FieldLabel>
                <Controller
                  control={control}
                  name="permissionKeys"
                  render={({ field }) => (
                    <PermissionCheckboxList
                      availablePermissions={availablePermissions}
                      selectedKeys={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>
            </FieldGroup>
          </div>

          <DialogFooter className={ROLE_DIALOG_CLASSES.footer}>
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={createRoleMutation.isPending}
            >
              {tc('cancel')}
            </Button>
            <Button isLoading={createRoleMutation.isPending} loadingText={t('creating')} type="submit" disabled={!isValid}>
              {t('createAction')}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
