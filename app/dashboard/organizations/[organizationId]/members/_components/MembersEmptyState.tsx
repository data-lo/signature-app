'use client';

import { useTranslations } from 'next-intl';
import { Users } from 'lucide-react';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import InviteMemberModal from './InviteMemberModal';
import { DataTableCard } from '@/components/data-table/data-table-card';
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar';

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
 * El botón de invitar vive en la barra de la tarjeta, como cuando hay miembros; el mensaje vacío
 * se mantiene dentro de la misma tarjeta.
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

      <DataTableCard className="rounded-[20px] shadow-none">
        {canManage && <DataTableToolbar><InviteMemberModal organizationId={organizationId} /></DataTableToolbar>}
      <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
        <Users className="size-10 text-muted-foreground" aria-hidden />

        <div className="flex max-w-md flex-col gap-1">
          <h2 className="font-heading text-xl font-medium text-foreground">
            {t('title')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('description')}
          </p>
        </div>

      </div>
      </DataTableCard>
    </div>
  );
}
