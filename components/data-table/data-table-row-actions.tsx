'use client';

import type { ReactNode } from 'react';
import { MoreHorizontal, MoreVertical } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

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
 * @param props.contentClassName - Clases extra del contenedor de opciones (p. ej. su ancho).
 * @param props.appearance - `compact` (por omisión): tres puntos verticales sin borde, como en
 *   Miembros y Roles. `outlined`: `⋯` horizontal en un botón con borde.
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
  contentClassName,
  appearance = 'compact',
}: {
  label: string;
  children: ReactNode;
  contentClassName?: string;
  appearance?: 'compact' | 'outlined';
}) {
  const isOutlined = appearance === 'outlined';
  const Icon = isOutlined ? MoreHorizontal : MoreVertical;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant={isOutlined ? 'outline' : 'ghost'}
            size="icon"
            aria-label={label}
          />
        }
      >
        <Icon className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={cn('w-56 max-w-[calc(100vw-2rem)] rounded-2xl p-1.5 text-gray-700 shadow-lg dark:text-foreground [&_[role=menuitem]]:min-h-10 [&_[role=menuitem]]:gap-3 [&_[role=menuitem]]:rounded-lg [&_[role=menuitem]]:px-3 [&_svg]:stroke-[1.6] [&_[data-variant=default]_svg]:text-muted-foreground', contentClassName)}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
