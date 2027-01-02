'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { useState, type ReactNode } from 'react';
import { BookUser, Eye, Search, SearchX, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { DirectoryContact } from '../_requests';
import { useDirectoryContactSearch } from '../_hooks/useDirectoryContactSearch';
import type { CollaboratorFormValues } from '../_schemas';

interface DirectoryContactsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** El contacto elegido con el botón "Firmante" de su resultado. */
  onSelectSigner: (contact: DirectoryContact) => void;
  /** El contacto elegido con el botón "Testigo" de su resultado. */
  onSelectWitness: (contact: DirectoryContact) => void;
  collaborators: CollaboratorFormValues[];
}

/**
 * Modal del Directorio en el paso de participantes: busca por nombre, apellidos o correo en el
 * Directorio de la cuenta activa (`GET /api/v1/directory-contacts?search=`) y, por cada contacto,
 * ofrece sumarlo como firmante o como testigo.
 *
 * Al abrirse, con el buscador vacío, lista los 15 contactos creados más recientemente, del más
 * nuevo al más antiguo (`GET /api/v1/directory-contacts` sin `search`; el orden y el tope los pone
 * el backend). Lo que no esté ahí se encuentra con el buscador, que consulta todo el Directorio, y
 * al borrar el texto vuelve ese listado inicial. Cerrado, no consulta nada.
 *
 * Elegir un contacto lo entrega a `onSelectSigner`/`onSelectWitness`; qué
 * tarjeta se arma con él lo decide quien lo abre (`collaboratorFromDirectoryContact`). Un contacto
 * sin usuario de la plataforma se marca como "Sin cuenta": se puede elegir igual, pero se agrega
 * como captura manual porque no hay usuario al que el backend pueda resolver. El texto escrito se
 * limpia al cerrar.
 *
 * @param props - Apertura del modal y acciones por resultado.
 * @returns El modal del Directorio.
 *
 * @throws Nada: los fallos de la búsqueda se muestran dentro del modal.
 *
 * @example
 * ```tsx
 * <DirectoryContactsDialog
 *   open={isOpen}
 *   onOpenChange={setIsOpen}
 *   collaborators={collaborators}
 *   onSelectSigner={(contact) => append(collaboratorFromDirectoryContact(contact, 'SIGNER'))}
 *   onSelectWitness={(contact) => append(collaboratorFromDirectoryContact(contact, 'WITNESS'))}
 * />
 * ```
 */
export default function DirectoryContactsDialog({
  open,
  onOpenChange,
  onSelectSigner,
  onSelectWitness,
  collaborators,
}: DirectoryContactsDialogProps) {
  const t = useTranslations('documentCreate');
  const tCommon = useTranslations('common.ui');
  const [input, setInput] = useState('');
  const { query, term } = useDirectoryContactSearch(input, open);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setInput('');
    onOpenChange(nextOpen);
  }

  let results: ReactNode;
  if (query.isPending) {
    results = (
      <div
        className="flex w-full flex-col gap-3 py-2"
        aria-label={t('directory.searching')}
      >
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  } else if (query.isError) {
    results = (
      <ErrorAlert message={t('directory.error')} />
    );
  } else if (query.data.length === 0) {
    results = term ? (
      <DirectoryEmptyState
        icon={<SearchX className="size-6" />}
        title={t('directory.noResults')}
        description={t('directory.noResultsDescription')}
      />
    ) : (
      <DirectoryEmptyState
        icon={<BookUser className="size-6" />}
        title={t('directory.emptyTitle')}
        description={t('directory.emptyDescription')}
      />
    );
  } else {
    results = (
      <ul
        className="flex flex-col"
        aria-label={t(term ? 'directory.results' : 'directory.recentResults')}
      >
        {query.data.map((contact) => (
          <DirectoryContactRow
            key={contact.id}
            contact={contact}
            addedRole={collaborators.find(
              (collaborator) =>
                (contact.linkedUserId && collaborator.linkedUserId === contact.linkedUserId) ||
                collaborator.email.trim().toLowerCase() === contact.email.trim().toLowerCase(),
            )?.collaboratorType}
            onSelectSigner={() => onSelectSigner(contact)}
            onSelectWitness={() => onSelectWitness(contact)}
          />
        ))}
      </ul>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[min(85vh,42rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border px-5 py-5 sm:px-7">
          <DialogTitle className="text-xl font-semibold">
            {t('directory.title')}
          </DialogTitle>
          <DialogDescription>
            {t('directory.description')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-4 px-5 py-6 sm:px-7">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              type="search"
              aria-label={t('directory.searchLabel')}
              placeholder={t('directory.searchPlaceholder')}
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
          </div>

          <div className="min-h-40 min-w-0 overflow-y-auto">{results}</div>
        </div>
        <div className="flex justify-end border-t border-border bg-muted/30 px-5 py-4 sm:px-7">
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleOpenChange(false)}
          >
            {tCommon('close')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Un resultado del Directorio: nombre, apellido y correo, con las acciones Testigo y Firmante.
 *
 * @param props - Contacto a pintar y sus dos acciones.
 * @returns La fila del resultado.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <DirectoryContactRow contact={contact} onSelectSigner={…} onSelectWitness={…} />
 * ```
 */
function DirectoryContactRow({
  contact,
  onSelectSigner,
  onSelectWitness,
  addedRole,
}: {
  contact: DirectoryContact;
  onSelectSigner: () => void;
  onSelectWitness: () => void;
  addedRole?: CollaboratorFormValues['collaboratorType'];
}) {
  const t = useTranslations('documentCreate');
  const fullName = `${contact.firstName} ${contact.lastName}`;

  return (
    <li className="flex flex-col gap-3 border-b border-border py-2 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-foreground">{fullName}</span>
        <span className="truncate text-xs text-muted-foreground">
          {contact.email}
          {!contact.linkedUserId && ` · ${t('directory.noAccount')}`}
        </span>
      </div>
      {addedRole ? (
        <span className="text-sm text-muted-foreground" role="status">
          {t(
            addedRole === 'SIGNER'
              ? 'directory.addedSigner'
              : 'directory.addedWitness',
          )}
        </span>
      ) : (
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <Button
            size="sm"
            type="button"
            variant="secondary"
            aria-label={t('directory.addAsWitness', { name: fullName })}
            onClick={onSelectWitness}
          >
            <Eye />
            {t('participants.witness')}
          </Button>
          <Button
            size="sm"
            type="button"
            variant="soft"
            aria-label={t('directory.addAsSigner', { name: fullName })}
            onClick={onSelectSigner}
          >
            <UserPlus />
            {t('participants.signer')}
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * Estado sin contenido del área de resultados (Directorio vacío o búsqueda sin coincidencias).
 *
 * @param props - Icono, título y texto de apoyo.
 * @returns El bloque centrado del estado vacío.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <DirectoryEmptyState icon={<SearchX />} title="Sin resultados" description="…" />
 * ```
 */
function DirectoryEmptyState({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center">
      <span className="text-muted-foreground">{icon}</span>
      <p className="font-medium text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}
