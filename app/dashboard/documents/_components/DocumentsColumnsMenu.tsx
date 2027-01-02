'use client';

import { useTranslations } from 'next-intl';
import { Columns3, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DOCUMENT_COLUMNS, type DocumentColumnId } from '../_config/columns';

interface DocumentsColumnsMenuProps {
  /** Columnas visibles, en el orden de la tabla. */
  visibleColumns: readonly DocumentColumnId[];
  /** Se llama al marcar o desmarcar una columna. */
  onColumnVisibilityChange: (
    columnId: DocumentColumnId,
    visible: boolean,
  ) => void;
  /** Vuelve a la configuración predeterminada. */
  onReset: () => void;
  /** Si la configuración actual ya es la predeterminada; deshabilita "Restablecer columnas". */
  isDefault: boolean;
}

/**
 * Botón "Personalizar columnas" de la tabla de documentos, con el menú para mostrar u ocultar
 * cada columna.
 *
 * Cada opción es un `menuitemcheckbox` con `aria-checked`, así que el lector de pantalla anuncia
 * si la columna está visible, y se marca con Enter o Espacio. El menú NO se cierra al marcar: se
 * suelen ajustar varias columnas seguidas. Documento e índice no aparecen en el menú.
 *
 * @param props.visibleColumns - Columnas visibles.
 * @param props.onColumnVisibilityChange - Cambio de visibilidad de una columna.
 * @param props.onReset - Restablece la configuración predeterminada.
 * @param props.isDefault - Si ya se está en la configuración predeterminada.
 * @returns El botón con su menú desplegable.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <DocumentsColumnsMenu
 *   visibleColumns={visibleColumns}
 *   onColumnVisibilityChange={setColumnVisibility}
 *   onReset={resetColumns}
 *   isDefault={isDefault}
 * />
 * ```
 */
export default function DocumentsColumnsMenu({
  visibleColumns,
  onColumnVisibilityChange,
  onReset,
  isDefault,
}: DocumentsColumnsMenuProps) {
  const t = useTranslations();
  const visible = new Set(visibleColumns);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="secondary" aria-label={t('documents.columns.customize')}>
            <Columns3 aria-hidden="true" />
            {t('documents.columns.button')}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-72 p-2">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground">{t('documents.columns.optional')}</DropdownMenuLabel>
          {DOCUMENT_COLUMNS.filter((column) => column.id !== 'document' && column.id !== 'index').map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              className="min-h-11 px-3 pr-11 text-sm font-normal [&_[data-slot=dropdown-menu-checkbox-item-indicator]]:right-3 [&_[data-slot=dropdown-menu-checkbox-item-indicator]]:size-5 [&_[data-slot=dropdown-menu-checkbox-item-indicator]]:rounded-sm [&_[data-slot=dropdown-menu-checkbox-item-indicator]]:border [&_[data-slot=dropdown-menu-checkbox-item-indicator]]:border-input data-checked:[&_[data-slot=dropdown-menu-checkbox-item-indicator]]:border-[#304f8c] data-checked:[&_[data-slot=dropdown-menu-checkbox-item-indicator]]:bg-[#304f8c] data-checked:[&_[data-slot=dropdown-menu-checkbox-item-indicator]]:text-white [&_[data-slot=dropdown-menu-checkbox-item-indicator]_svg]:size-3.5"
              checked={visible.has(column.id)}
              onCheckedChange={(checked) =>
                onColumnVisibilityChange(column.id, checked)
              }
            >
              {t(column.label)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={isDefault} onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          {t('documents.columns.reset')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
