import type { ReactNode } from 'react';

/** Área de búsqueda y acciones dentro de la tarjeta de una tabla. */
export function DataTableToolbar({ children }: { children: ReactNode }) {
  return (
    <div data-slot="data-table-toolbar" className="flex flex-wrap items-center justify-end gap-2.5 border-b border-border p-4 sm:p-5">
      {children}
    </div>
  );
}
