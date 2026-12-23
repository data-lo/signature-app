import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { translateIfKey } from '@/lib/i18n/translate-if-key';

import { cn } from '@/lib/utils';

/**
 * Encabezado de una pantalla del dashboard: título, una descripción breve de para qué sirve y,
 * a la derecha, las acciones principales (p. ej. "Crear documento").
 *
 * Es el ÚNICO encabezado de pantalla de la aplicación. Antes convivían tres —`h1` de 18 px en los
 * listados, de 24 px en Planes y Suscripciones y de 30 px en el detalle de un documento—, y cada
 * pantalla parecía de un producto distinto. Ahora todas comparten tamaño, tipografía y espaciado.
 *
 * - **Títulos largos**: el nombre de un documento puede ser una sola palabra de 80 caracteres;
 *   `overflow-wrap:anywhere` lo parte en vez de desbordar la pantalla en móvil.
 * - **Acciones**: se quedan a la derecha mientras el título tenga al menos 16 rem; si no caben,
 *   bajan a su propia línea (`flex-wrap`) en vez de apretar el título.
 *
 * @param props.eyebrow - Antetítulo opcional sobre el `h1` (p. ej. en qué cuenta se está mirando).
 * @param props.title - Título de la pantalla; se pinta como `h1`.
 * @param props.description - Una o dos frases sobre el propósito de la pantalla.
 * @param props.actions - Botones principales de la pantalla.
 * @param props.className - Clases extra del contenedor.
 * @returns El encabezado.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <PageHeader
 *   title="Directorio"
 *   description="Guarda contactos para reutilizarlos al configurar firmantes o testigos."
 *   actions={<Button>Crear contacto</Button>}
 * />
 * ```
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const t = useTranslations();
  const translate = (node: ReactNode) =>
    typeof node === 'string' ? translateIfKey(t, node) : node;
  return (
    <div
      data-slot="page-header"
      className={cn(
        'flex flex-wrap items-end justify-between gap-4',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
        {eyebrow && (
          <p className="text-[13px] font-semibold tracking-wider text-primary uppercase dark:text-blue-300">
            {translate(eyebrow)}
          </p>
        )}
        <h1 className="font-heading text-3xl font-bold tracking-tight text-gray-900 [overflow-wrap:anywhere] dark:text-foreground">
          {translate(title)}
        </h1>
        {description && (
          <p className="text-base text-muted-foreground">{translate(description)}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
