'use client';

import { useTranslations } from 'next-intl';
import { Users } from 'lucide-react';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import InviteMemberModal from './InviteMemberModal';

interface MembersEmptyStateProps {
  organizationId: string;
}

/**
 * Lo que se ve cuando la organización todavía no tiene miembros.
 *
 * Reemplaza a la tabla por completo: no se dibujan encabezados ni columnas. Una tabla con sus
 * seis títulos y ningún renglón no dice "todavía no invitaste a nadie", dice "algo no cargó" —y
 * deja al administrador esperando en lugar de actuar.
 *
 * El botón de invitar vive aquí, y no en una cabecera común, para que no aparezca duplicado:
 * cuando hay miembros lo ofrece `MembersManager`, y cuando no los hay, este estado.
 * Es además el único momento en que el llamado a la acción es lo principal de la pantalla.
 *
 * El gate de administrador es el mismo que rige la tabla: quien sólo puede leer no ve acciones
 * que el backend va a rechazar.
 *
 * @param props - Organización activa, a la que se invita.
 * @returns El estado vacío con la acción de invitar.
 * @throws Nada.
 *
 * @example
 * ```tsx
 * {members.length === 0 && <MembersEmptyState organizationId={organizationId} />}
 * ```
 */
export default function MembersEmptyState({
  organizationId,
}: MembersEmptyStateProps) {
  const { can } = usePermissions();
  const canManage = can('MEMBER.INVITE');
  const t = useTranslations('members.empty');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={DASHBOARD_PAGES.members.title}
        description={DASHBOARD_PAGES.members.description}
      />

      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border px-6 py-12 text-center">
        <Users className="size-10 text-muted-foreground" aria-hidden />

        <div className="flex max-w-md flex-col gap-1">
          <h2 className="font-heading text-xl font-medium text-foreground">
            {t('title')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('description')}
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <InviteMemberModal organizationId={organizationId} />
          </div>
        )}
      </div>
    </div>
  );
}
