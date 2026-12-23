'use client';

import { useTranslations } from 'next-intl';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DocumentView } from '@/lib/enums/document';
import { DOCUMENT_INBOX_TABS, DOCUMENT_VIEW_LABELS } from '../_config/filters';

interface DocumentsViewTabsProps {
  /** Pestaña activa (`filters.view`). */
  value: DocumentView;
  /** Se llama al activar otra pestaña. */
  onChange: (view: DocumentView) => void;
  /** Id de la tabla que las pestañas recortan, para `aria-controls`. */
  controlsId: string;
}

/**
 * Pestañas de la bandeja: Todos, Pendientes de mi firma, Pendientes y Completados.
 *
 * Cada pestaña es un `view` del endpoint (ver `DOCUMENT_INBOX_TABS`): cambiarla vuelve a pedir la
 * lista con la búsqueda y los filtros que ya estaban, así que se combinan en vez de reemplazarse.
 *
 * Usa las pestañas de Base UI (`role="tablist"`/`role="tab"`, `aria-selected`): con el teclado,
 * Tab entra a la pestaña activa, las flechas recorren las demás y Enter/Espacio activa la
 * enfocada. No se activa al mover el foco con las flechas, para no lanzar una consulta por cada
 * pestaña por la que se pasa. En pantallas angostas la fila se desplaza en horizontal en vez de
 * partirse en dos líneas.
 *
 * Una sola tabla sirve a las cuatro pestañas, así que no hay un panel por pestaña: cada pestaña
 * apunta a la tabla con `aria-controls`.
 *
 * @param props - Ver `DocumentsViewTabsProps`.
 * @returns La fila de pestañas.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <DocumentsViewTabs value={filters.view} onChange={(view) => …} controlsId="documents-table" />
 * ```
 */
export default function DocumentsViewTabs({
  value,
  onChange,
  controlsId,
}: DocumentsViewTabsProps) {
  const t = useTranslations();
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (next !== value) onChange(next as DocumentView);
      }}
      className="mb-6 border-b border-border"
    >
      <div className="-mb-px overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <TabsList
          variant="line"
          aria-label={t('documents.views.label')}
          className="h-auto gap-6 p-0 group-data-horizontal/tabs:!h-auto"
        >
          {DOCUMENT_INBOX_TABS.map((view) => (
            <TabsTrigger
              key={view}
              value={view}
              aria-controls={controlsId}
              className="h-auto flex-none rounded-none px-0 pt-2 pb-4 text-sm font-medium text-muted-foreground after:!bottom-0 after:h-[2px] after:bg-primary hover:text-foreground data-active:font-semibold data-active:text-primary dark:data-active:text-blue-300"
            >
              {t(DOCUMENT_VIEW_LABELS[view])}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
    </Tabs>
  );
}
