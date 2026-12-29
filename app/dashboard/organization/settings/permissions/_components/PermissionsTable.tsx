'use client';

import { useTranslations } from 'next-intl';
import { Pencil, Trash2 } from 'lucide-react';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { DataTableRowActions } from '@/components/data-table/data-table-row-actions';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { OrganizationPermission } from '@/lib/api/organization-permissions';

interface PermissionsTableProps {
  permissions: OrganizationPermission[];
  canManage: boolean;
  onEdit?: (permission: OrganizationPermission) => void;
  onDelete?: (permission: OrganizationPermission) => void;
}

export default function PermissionsTable({
  permissions,
  canManage,
  onEdit,
  onDelete,
}: PermissionsTableProps) {
  const t = useTranslations('organization.permissions');
  const tc = useTranslations('common.actions');
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('name')}</TableHead>
          <TableHead>{t('status')}</TableHead>
          {canManage && <TableHead />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {permissions.map((permission) => (
          <TableRow key={permission.id}>
            <TableCell>{permission.name}</TableCell>
            <TableCell>
              <div className="flex items-center gap-1.5">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${
                    permission.isActive ? 'bg-emerald-500' : 'bg-gray-400'
                  }`}
                />
                <span>{permission.isActive ? t('active') : t('inactive')}</span>
              </div>
            </TableCell>
            {canManage && (
              <TableCell>
                <DataTableRowActions label={t('rowActions', { name: permission.name })}>
                  <DropdownMenuItem onClick={() => onEdit?.(permission)}>
                    <Pencil className="size-4" />
                    {t('edit')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDelete?.(permission)}
                  >
                    <Trash2 className="size-4" />
                    {tc('delete')}
                  </DropdownMenuItem>
                </DataTableRowActions>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
