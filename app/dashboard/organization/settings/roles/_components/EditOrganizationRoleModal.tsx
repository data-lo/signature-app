'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { TextField } from '@/components/form/text-field';
import { Form } from '@/components/form/form';
import type { OrganizationRole } from '@/lib/api/organization-roles';
import {
  saveOrganizationRoleSchema,
  staticPermissionKeysOf,
  type SaveOrganizationRoleFormValues,
} from '../_schemas';
import PermissionCheckboxList from './PermissionCheckboxList';
import { ROLE_DIALOG_CLASSES } from './role-dialog-layout';

interface EditOrganizationRoleModalProps {
  role: OrganizationRole | null;
  /** Catálogo estático completo, para ofrecerlo entero aunque este rol no tenga todos. */
  availablePermissions: OrganizationRole['permissions'];
  onOpenChange: (open: boolean) => void;
  onConfirm: (roleId: string, values: SaveOrganizationRoleFormValues) => void;
  confirming?: boolean;
}

/** Edita nombre y permisos de un rol personalizado. Nunca se abre para ADMIN/MEMBER. */
export default function EditOrganizationRoleModal({
  role,
  availablePermissions,
  onOpenChange,
  onConfirm,
  confirming,
}: EditOrganizationRoleModalProps) {
  const t = useTranslations('organization.roles');
  const tc = useTranslations('common.actions');
  const open = role !== null;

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

  useEffect(() => {
    if (role) {
      reset({
        name: role.name,
        permissionKeys: staticPermissionKeysOf(role.permissions),
      });
    }
  }, [role, reset]);

  function onSubmit(values: SaveOrganizationRoleFormValues) {
    if (!role) return;
    onConfirm(role.id, values);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={ROLE_DIALOG_CLASSES.content}>
        <DialogHeader className={ROLE_DIALOG_CLASSES.header}>
          <DialogTitle>{t('editTitle')}</DialogTitle>
          <DialogDescription>
            {t('editDescription', { name: role?.name ?? '' })}
          </DialogDescription>
        </DialogHeader>

        <Form onSubmit={handleSubmit(onSubmit)} className={ROLE_DIALOG_CLASSES.form}>
          <div data-slot="role-dialog-body" className={ROLE_DIALOG_CLASSES.body}>
            <FieldGroup>
              <TextField
                id="edit-role-name"
                label={t('name')}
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
              onClick={() => onOpenChange(false)}
              disabled={confirming}
            >
              {tc('cancel')}
            </Button>
            <Button isLoading={confirming} fitLabel loadingText={tc('saving')} type="submit" disabled={!isValid}>
              {tc('save')}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
