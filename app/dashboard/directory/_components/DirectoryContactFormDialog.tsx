'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TextField } from '@/components/form/text-field';
import { Form } from '@/components/form/form';
import type { DirectoryContact } from '../_requests';
import {
  directoryContactFormValuesOf,
  directoryContactSchema,
  type DirectoryContactFormValues,
} from '../_schemas';

interface DirectoryContactFormDialogProps {
  open: boolean;
  /** Contacto que se edita; `null` abre el modal en modo alta. */
  contact: DirectoryContact | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: DirectoryContactFormValues) => void;
  /** La mutación está en curso: bloquea el envío y el cierre por botón. */
  submitting?: boolean;
}

/**
 * Modal de alta y edición de un contacto del Directorio: el mismo formulario y el mismo esquema
 * Zod (`directoryContactSchema`) para los dos casos.
 *
 * El modo lo decide `contact`: sin contacto es un alta con los campos vacíos; con contacto abre
 * con sus datos para editarlos. Cada vez que se abre, el formulario se reinicia con los valores
 * de ese modo, así que lo escrito en un alta cancelada no reaparece al editar otro contacto.
 *
 * No llama a la API: entrega los valores ya validados (y recortados) a `onSubmit`, y quien lo
 * monta decide qué mutación correr y cuándo cerrarlo.
 *
 * @param props - Apertura, contacto a editar, envío y estado de la mutación.
 * @returns El modal con el formulario.
 *
 * @example
 * ```tsx
 * <DirectoryContactFormDialog
 *   open={dialogOpen}
 *   contact={editingContact}
 *   onOpenChange={setDialogOpen}
 *   onSubmit={handleSubmit}
 *   submitting={mutation.isPending}
 * />
 * ```
 */
export default function DirectoryContactFormDialog({
  open,
  contact,
  onOpenChange,
  onSubmit,
  submitting = false,
}: DirectoryContactFormDialogProps) {
  const t = useTranslations('directory.formDialog');
  const tc = useTranslations('common.actions');
  const isEditing = contact !== null;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DirectoryContactFormValues>({
    resolver: zodResolver(directoryContactSchema),
    mode: 'onChange',
    defaultValues: directoryContactFormValuesOf(contact),
  });

  useEffect(() => {
    if (open) {
      reset(directoryContactFormValuesOf(contact));
    }
  }, [open, contact, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(85vh,42rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border px-5 py-5 sm:px-7">
          <DialogTitle className="text-xl font-semibold">
            {isEditing ? t('editTitle') : t('createTitle')}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? t('editDescription', {
                  name: `${contact.firstName} ${contact.lastName}`,
                })
              : t('createDescription')}
          </DialogDescription>
        </DialogHeader>

        <Form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-col">
          <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto px-5 py-6 sm:grid-cols-2 sm:px-7">
            <TextField
              id="directory-contact-first-name"
              label={t('firstName')}
              placeholder={t('firstNamePlaceholder')}
              autoComplete="off"
              error={errors.firstName}
              {...register('firstName')}
            />
            <TextField
              id="directory-contact-last-name"
              label={t('lastName')}
              placeholder={t('lastNamePlaceholder')}
              autoComplete="off"
              error={errors.lastName}
              {...register('lastName')}
            />
            <div className="sm:col-span-2">
              <TextField
                id="directory-contact-email"
                label={t('email')}
                placeholder={t('emailPlaceholder')}
                type="email"
                autoComplete="off"
                error={errors.email}
                {...register('email')}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-7">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {tc('cancel')}
            </Button>
            <Button isLoading={submitting} fitLabel loadingText={tc('saving')} type="submit">
              {tc('save')}
            </Button>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
