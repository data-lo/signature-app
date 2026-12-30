'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { useOrganizationPermissions } from '@/lib/hooks/useOrganizationPermissions';
import { useUpdateOrganizationPermission } from '../_hooks/useUpdateOrganizationPermission';
import { useDeleteOrganizationPermission } from '../_hooks/useDeleteOrganizationPermission';
import PermissionsTable from './PermissionsTable';
import CreatePermissionModal from './CreatePermissionModal';
import EditPermissionModal from './EditPermissionModal';
import DeletePermissionDialog from './DeletePermissionDialog';
import type { OrganizationPermission } from '@/lib/api/organization-permissions';
import { PageHeader } from '@/components/page-header';
import { DataTableCard } from '@/components/data-table/data-table-card';
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar';

export default function PermissionsView() {
  const t = useTranslations('organization.permissions');
  const activeAccount = useAuthStore((state) => state.activeAccount);
  const { can } = usePermissions();
  const canReadOrganization = can('ORGANIZATION.READ');
  const [editingPermission, setEditingPermission] =
    useState<OrganizationPermission | null>(null);
  const [deletingPermission, setDeletingPermission] =
    useState<OrganizationPermission | null>(null);

  const organizationId = activeAccount?.organizationId ?? null;
  const { data: permissions, isLoading: permissionsLoading } =
    useOrganizationPermissions(organizationId, canReadOrganization);
  const updatePermissionMutation = useUpdateOrganizationPermission(organizationId);
  const deletePermissionMutation = useDeleteOrganizationPermission(organizationId);

  if (activeAccount?.accountType !== 'ORGANIZATION') {
    return (
      <p className="text-sm text-muted-foreground">
        {t('selectOrganization')}
      </p>
    );
  }

  if (!canReadOrganization) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('forbidden')}
      </p>
    );
  }

  function handleConfirmEdit(
    permissionId: string,
    changes: { name: string; isActive: boolean },
  ) {
    updatePermissionMutation.mutate(
      { permissionId, changes },
      { onSuccess: () => setEditingPermission(null) },
    );
  }

  function handleConfirmDelete(permissionId: string) {
    deletePermissionMutation.mutate(permissionId, {
      onSuccess: () => setDeletingPermission(null),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="navigation.groups.organization" title={t('title')} description={t('description')} />

      <DataTableCard className="rounded-[20px] shadow-none">
      <DataTableToolbar><CreatePermissionModal organizationId={organizationId as string} /></DataTableToolbar>
      {permissionsLoading ? (
        <p className="p-4 text-sm text-muted-foreground">{t('loading')}</p>
      ) : (
        <PermissionsTable
          permissions={permissions ?? []}
          canManage
          onEdit={setEditingPermission}
          onDelete={setDeletingPermission}
        />
      )}
      </DataTableCard>

      <EditPermissionModal
        permission={editingPermission}
        onOpenChange={(open) => !open && setEditingPermission(null)}
        onConfirm={handleConfirmEdit}
        confirming={updatePermissionMutation.isPending}
      />

      <DeletePermissionDialog
        permission={deletingPermission}
        onOpenChange={(open) => !open && setDeletingPermission(null)}
        onConfirm={handleConfirmDelete}
        confirming={deletePermissionMutation.isPending}
      />
    </div>
  );
}
