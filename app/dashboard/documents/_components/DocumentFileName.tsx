'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface DocumentFileNameProps {
  /** Nombre completo del archivo, tal como lo devuelve el backend. */
  fileName: string;
  /**
   * Ruta del detalle del documento. Con ella el nombre es un enlace —el único camino al detalle
   * desde la tabla—; sin ella es texto.
   */
  href?: string;
}

/**
 * Indica si el texto del elemento está recortado por `text-overflow: ellipsis`.
 *
 * Se mide al momento de abrir y no con un `ResizeObserver`: lo único que importa es si está
 * recortado CUANDO el usuario pide el tooltip, y así la tabla no carga un observador por fila.
 *
 * @param element - El elemento con `truncate`, o `null` si aún no está montado.
 * @returns `true` si el contenido es más ancho que el espacio visible.
 *
 * @example
 * ```ts
 * isTextTruncated(buttonRef.current); // true con "Contrato de prestación de servi…"
 * ```
 */
export function isTextTruncated(element: HTMLElement | null): boolean {
  return element !== null && element.scrollWidth > element.clientWidth;
}

/**
 * Nombre del documento en la tabla: un enlace al detalle, en una sola línea, recortado con puntos
 * suspensivos cuando no cabe en la columna y con el nombre completo en el Tooltip del proyecto.
 *
 * - **Es un enlace de verdad** (`<a href>` vía `next/link`), no un botón que delega en la fila.
 *   Antes la fila entera abría el detalle y el nombre era sólo su paso de teclado; ahora el clic
 *   en el resto de la fila no navega, y el enlace se comporta como cualquier otro: Enter lo abre,
 *   Ctrl/Cmd+clic lo abre en otra pestaña, y el lector de pantalla lo anuncia como enlace.
 * - **Hover y foco visibles.** Subrayado al pasar el cursor y anillo de foco al llegar con Tab.
 * - **No altera la fila ni la columna.** El recorte es sólo visual (`truncate`) dentro del ancho
 *   que fija la celda. El tooltip se pinta en un portal, fuera del flujo de la tabla.
 * - **El tooltip sólo aparece si el nombre está recortado.** Por eso es controlado: `onOpenChange`
 *   sólo lo deja abrir cuando `isTextTruncated` lo confirma. Se abre también con el foco.
 * - **Lectores de pantalla.** El recorte no toca el texto del DOM, que sigue siendo el nombre
 *   completo, y ése es el nombre accesible del enlace.
 *
 * Sin `href` es un `span` enfocable: no se anuncia como control, pero el tooltip sigue abriéndose
 * con el foco.
 *
 * @param props - Ver `DocumentFileNameProps`.
 * @returns El nombre recortable con su tooltip.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <DocumentFileName fileName={doc.fileName} href={`/dashboard/documents/${doc.id}`} />
 * ```
 */
export default function DocumentFileName({
  fileName,
  href,
}: DocumentFileNameProps) {
  // Tipado como botón porque así lo declara `TooltipTrigger`; el elemento real es un `a` o un
  // `span`, e `isTextTruncated` sólo usa lo que comparten.
  const nameRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <Tooltip
      open={open}
      onOpenChange={(nextOpen) =>
        setOpen(nextOpen && isTextTruncated(nameRef.current))
      }
    >
      <TooltipTrigger
        ref={nameRef}
        render={href ? <Link href={href} /> : <span tabIndex={0} />}
        className={cn(
          'block w-full min-w-0 truncate rounded-sm text-left uppercase outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
          href &&
            'font-medium text-primary underline-offset-3 hover:underline focus-visible:underline dark:text-blue-300',
        )}
      >
        {fileName}
      </TooltipTrigger>
      {/* Los nombres de archivo suelen no tener espacios: sin `break-words` uno largo se saldría
          del ancho máximo del tooltip en vez de pasar a la línea siguiente. */}
      <TooltipContent className="break-words">{fileName}</TooltipContent>
    </Tooltip>
  );
}
