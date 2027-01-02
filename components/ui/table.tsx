'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Tabla con desplazamiento horizontal y vertical dentro de su contenedor.
 *
 * El contenedor es lo único que se desplaza cuando las columnas no caben: así la pantalla que la
 * contiene conserva su ancho. Una tabla ancha que deba poder recorrerse con teclado le pasa
 * `containerProps` con `tabIndex={0}`, `role="region"` y un `aria-label`: sin foco, las flechas
 * no tienen a quién desplazar.
 *
 * @param props.containerProps - Atributos del `div` que desplaza; `className` se suma al suyo.
 * @param props - El resto va al `table`.
 * @returns El contenedor con la tabla.
 *
 * @example
 * ```tsx
 * <Table containerProps={{ tabIndex: 0, role: 'region', 'aria-label': 'Documentos' }}>…</Table>
 * ```
 */
function Table({
  className,
  containerProps,
  ...props
}: React.ComponentProps<'table'> & {
  containerProps?: React.ComponentProps<'div'>;
}) {
  return (
    <div
      data-slot="table-container"
      tabIndex={0}
      {...containerProps}
      className={cn('relative max-h-[60vh] w-full overflow-x-auto overflow-y-auto focus-visible:outline-2 focus-visible:outline-ring', containerProps?.className)}
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('sticky top-0 z-10 bg-[#fafafa] dark:bg-muted [&_tr]:border-b [&_tr:hover]:bg-transparent', className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        'border-t bg-muted/50 font-medium [&>tr]:last:border-b-0',
        className,
      )}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted',
        className,
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-12 px-4 text-left align-middle text-[13px] font-semibold uppercase tracking-wide whitespace-nowrap text-gray-500 first:pl-5 last:pr-5 dark:text-muted-foreground [&:has([role=checkbox])]:pr-0',
        className,
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-4 py-2 align-middle whitespace-nowrap first:pl-5 last:pr-5 [&:has([role=checkbox])]:pr-0',
        className,
      )}
      {...props}
    />
  );
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-4 text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
};
