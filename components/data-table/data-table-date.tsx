'use client';

import { useLocale } from 'next-intl';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  EMPTY_DATE_PLACEHOLDER,
  formatFullDateTime,
  formatShortDate,
} from '@/lib/format-datetime';

interface DataTableDateProps {
  /** Fecha ISO tal como la devuelve el backend (`createdAt`, `signedAt`, `joinedAt`). */
  date: string | Date | null | undefined;
  /** Lo que se muestra, atenuado, cuando no hay fecha o no es parseable. */
  emptyLabel?: string;
  /**
   * Cómo se escribe la fecha a la vista. Por omisión `formatShortDate` (`DD/MM/YYYY`); la columna
   * "Última actividad" de Documentos usa `formatActivityDate` ("Hoy, 10:42"). El tooltip sigue
   * mostrando la fecha completa en cualquier caso.
   */
  format?: (date: string | Date) => string;
}

/**
 * Fecha de una tabla de listado: el formato compacto `DD/MM/YYYY` a la vista y, en un tooltip,
 * la fecha completa con hora de 24 horas (`"LUNES 20 DE NOVIEMBRE 16:00"`).
 *
 * Sin fecha válida no hay tooltip: se muestra `emptyLabel` como texto plano, para no abrir un
 * aviso vacío ni con un valor inválido. El disparador es un botón (el de `TooltipTrigger`) para
 * que el detalle también se alcance con el teclado; como el contenido del tooltip no se anuncia
 * por sí solo, la fecha completa va además en un texto `sr-only` dentro del disparador. El clic
 * sobre la fecha no se detiene ni abre nada: en Documentos el detalle se abre sólo desde el
 * enlace del nombre.
 *
 * Nació en la tabla de Documentos (`DocumentDate`) y se movió aquí para que Miembros y Roles
 * muestren sus fechas igual.
 *
 * Las dos fechas se resuelven en la zona horaria del navegador, que es la del usuario: la
 * aplicación no tiene hoy una zona configurada. Si llega a tenerla, hay que pasarla a
 * `formatFullDateTime` y también a `formatShortDate`, para que ambas digan el mismo día.
 *
 * @param props - Ver `DataTableDateProps`.
 * @returns La fecha con su tooltip, o `emptyLabel` atenuado si no hay fecha válida.
 *
 * @example
 * ```tsx
 * <DataTableDate date={doc.signedAt} emptyLabel="No disponible" />
 * ```
 */
export function DataTableDate({
  date,
  emptyLabel = EMPTY_DATE_PLACEHOLDER,
  format,
}: DataTableDateProps) {
  const locale = useLocale();
  const fullDateTime = formatFullDateTime(date, undefined, locale);

  if (fullDateTime === null || !date) {
    return <span className="text-muted-foreground">{emptyLabel}</span>;
  }

  return (
    <Tooltip>
      <TooltipTrigger className="cursor-[inherit] rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {format ? format(date) : formatShortDate(date, undefined, locale)}
        <span className="sr-only">, {fullDateTime}</span>
      </TooltipTrigger>
      <TooltipContent>{fullDateTime}</TooltipContent>
    </Tooltip>
  );
}
