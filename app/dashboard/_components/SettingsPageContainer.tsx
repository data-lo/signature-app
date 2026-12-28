import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * Ancho máximo de las pantallas de configuración (Información personal, Facturación e Información
 * de la organización): 56 rem (896 px). Alcanza para los formularios de dos columnas sin que cada
 * campo se estire de lado a lado en monitores grandes.
 */
export const SETTINGS_PAGE_MAX_WIDTH_CLASS = 'max-w-4xl';

/**
 * Columna centrada que comparten las pantallas de configuración: centra horizontalmente el
 * encabezado y las tarjetas dentro del área principal, con un ancho máximo común y el mismo
 * espacio entre bloques en las tres.
 *
 * No aporta márgenes de página: va DENTRO de `PageContainer` (directo en la página o en el layout
 * de la sección, como en la configuración de la organización), que es quien pone el margen
 * lateral y vertical. Por debajo del ancho máximo ocupa todo el ancho disponible, así que en
 * pantallas angostas se comporta igual que antes. `min-w-0` evita que un hijo ancho la ensanche.
 *
 * Sólo cambia el ancho y la posición del contenido: la alineación interna de cada tarjeta y de
 * sus formularios sigue siendo la de cada componente.
 *
 * @param props - Props de un `div`; `className` se combina con las clases base.
 * @returns El contenedor centrado.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <PageContainer>
 *   <SettingsPageContainer>
 *     <PageHeader {...DASHBOARD_PAGES.billing} />
 *     <TaxDetailsView />
 *   </SettingsPageContainer>
 * </PageContainer>
 * ```
 */
export default function SettingsPageContainer({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      data-slot="settings-page-container"
      className={cn(
        'mx-auto flex w-full min-w-0 flex-col gap-6',
        SETTINGS_PAGE_MAX_WIDTH_CLASS,
        className,
      )}
      {...props}
    />
  );
}
