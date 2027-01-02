'use client';

import type { ReactNode } from 'react';
import { MoreVertical } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/**
 * Menú contextual de una fila: el botón de tres puntos y la lista de acciones alineada a la
 * derecha.
 *
 * Sólo pone el disparador y el contenedor; las opciones (`DropdownMenuItem`) las decide cada
 * tabla, que es la que sabe qué se puede hacer con sus registros y con qué permiso. El
 * disparador lleva nombre accesible propio porque una fila puede tener más de un botón (p. ej.
 * el contador de permisos), y "el primer botón de la fila" no lo identificaría.
 *
 * @param props.label - Nombre accesible del disparador (p. ej. "Acciones de ana@acme.com").
 * @param props.children - Las opciones del menú.
 * @returns El menú de la fila.
 *
 * @example
 * ```tsx
 * <DataTableRowActions label={`Acciones de ${role.name}`}>
 *   <DropdownMenuItem onClick={() => onEdit(role)}>Editar</DropdownMenuItem>
 * </DataTableRowActions>
 * ```
 */
export function DataTableRowActions({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button iconOnly size="sm" aria-label={label} />}>
        <MoreVertical aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
