'use client';

import { Fragment } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { translateIfKey } from '@/lib/i18n/translate-if-key';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { cn } from '@/lib/utils';
import { useDocumentDetail } from '../documents/[documentId]/_hooks/useDocumentDetail';
import { NAV_GROUP_LABELS } from '../_config/nav-groups';
import { DASHBOARD_PAGES } from '../_config/page-headings';
import DocumentsAvailability from './DocumentsAvailability';

interface Crumb {
  label: string;
  /** Sin `href` el nivel no es interactivo: o es un agrupador sin página propia, o es la página
   * actual, que siempre va al final. */
  href?: string;
}

/** "Documentos", enlazado al listado: el padre del alta y del detalle de un documento. */
const DOCUMENTS_PARENT_CRUMB: Crumb = {
  label: DASHBOARD_PAGES.documents.title,
  href: DASHBOARD_PAGES.documents.href,
};

/**
 * Breadcrumbs de las páginas de detalle o subordinadas, y SÓLO de ellas.
 *
 * **Las páginas principales no están, a propósito**: Documentos, Directorio, Planes,
 * Suscripciones, Información personal, Información de la organización, Roles y permisos, Crear
 * organización y Permisos. Ya las ubica su entrada resaltada en el menú lateral, y su encabezado
 * dice cómo se llaman; un breadcrumb de un nivel ("Documentos") o encabezado por un agrupador
 * ("Pagos / Planes") sólo repetía eso. El breadcrumb aparece cuando hay un camino que recorrer:
 * una página padre a la que volver.
 *
 * Los nombres salen de `DASHBOARD_PAGES`, la misma fuente del menú lateral y de los títulos de
 * cada pantalla. Los agrupadores (Configuración, Organización) salen de `NAV_GROUP_LABELS` y van
 * sin `href`: agrupan pantallas en el menú pero no tienen una propia a la que llevar.
 */
const SUBPAGE_CRUMBS: Record<string, Crumb[]> = {
  [DASHBOARD_PAGES.documentCreate.href]: [
    DOCUMENTS_PARENT_CRUMB,
    { label: DASHBOARD_PAGES.documentCreate.title },
  ],
  [DASHBOARD_PAGES.identity.href]: [
    { label: NAV_GROUP_LABELS.settings },
    {
      label: DASHBOARD_PAGES.personalInformation.title,
      href: DASHBOARD_PAGES.personalInformation.href,
    },
    { label: DASHBOARD_PAGES.identity.title },
  ],
};

const DOCUMENT_DETAIL_PATTERN = /^\/dashboard\/documents\/([^/]+)$/;

/**
 * Administrar miembros, cuya ruta lleva el `organizationId`. No puede entrar en el mapa estático
 * por eso mismo, y no hace falta resolver el nombre de la organización: el nivel que se muestra
 * es la sección, no la organización.
 */
const ORGANIZATION_MEMBERS_PATTERN =
  /^\/dashboard\/organizations\/[^/]+\/members$/;

/**
 * Jerarquía de breadcrumbs de una ruta del dashboard.
 *
 * @param pathname - Ruta actual.
 * @returns Los niveles, del más general al actual; vacío en una página principal.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * useCrumbs('/dashboard/documents/create');
 * // [{ label: 'Documentos', href: '/dashboard/documents' }, { label: 'Crear documento' }]
 * ```
 */
function useCrumbs(pathname: string): Crumb[] {
  const subpageCrumbs = SUBPAGE_CRUMBS[pathname];
  // Sólo se interpreta como un id de documento si la ruta no es una subpágina conocida:
  // "/dashboard/documents/create" también es un solo segmento bajo /dashboard/documents, y sin
  // esta guarda dispararía un GET /document/create inexistente.
  const documentId = subpageCrumbs
    ? undefined
    : pathname.match(DOCUMENT_DETAIL_PATTERN)?.[1];
  const { data: document } = useDocumentDetail(documentId ?? '', {
    enabled: !!documentId,
  });

  if (documentId) {
    return [
      DOCUMENTS_PARENT_CRUMB,
      { label: document?.fileName ?? 'navigation.documentDetail' },
    ];
  }

  if (ORGANIZATION_MEMBERS_PATTERN.test(pathname)) {
    return [
      { label: NAV_GROUP_LABELS.organization },
      { label: DASHBOARD_PAGES.members.title },
    ];
  }

  return subpageCrumbs ?? [];
}

/**
 * Barra superior del dashboard: breadcrumbs a la izquierda —sólo en páginas de detalle o
 * subordinadas— y el saldo de documentos a la derecha.
 *
 * **La barra se dibuja siempre**, también en las páginas principales, donde no hay breadcrumb:
 * el saldo no depende de la jerarquía de la ruta y no puede irse con
 * ella. Sin breadcrumb, el saldo queda alineado a la derecha.
 *
 * @returns La barra.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <DashboardBreadcrumbs />
 * ```
 */
export default function DashboardBreadcrumbs() {
  const t = useTranslations();
  const pathname = usePathname();
  const crumbs = useCrumbs(pathname).map((crumb) => ({
    ...crumb,
    label: translateIfKey(t, crumb.label),
  }));
  const hasCrumbs = crumbs.length > 0;

  return (
    /* La fila se envuelve en móvil en vez de recortarse: con `flex-wrap` los saldos
       bajan a una segunda línea y nada desborda. En pantallas `sm` y mayores se fuerza una sola
       línea (`sm:flex-nowrap`) y quien cede espacio es el breadcrumb, que trunca su último
       nivel. `min-h-10` y no `h-10`: un breadcrumb de tres niveles no cabe en una línea de
       teléfono, y con altura fija la segunda línea se montaba sobre el contenido. */
    <div
      className={cn(
        'flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-6 py-3 sm:flex-nowrap',
        hasCrumbs ? 'justify-between' : 'justify-end',
      )}
    >
      {hasCrumbs && (
        <Breadcrumb className="flex items-center">
          <BreadcrumbList>
            {crumbs.map((crumb, index) => {
              const isLast = index === crumbs.length - 1;
              return (
                <Fragment key={`${crumb.label}-${index}`}>
                  {index > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem
                    className={isLast ? 'min-w-0 max-w-[55vw] sm:max-w-xs' : ''}
                  >
                    {isLast ? (
                      <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                    ) : crumb.href ? (
                      <BreadcrumbLink href={crumb.href}>
                        {crumb.label}
                      </BreadcrumbLink>
                    ) : (
                      // Agrupador sin página propia: se muestra atenuado, no como enlace ni
                      // como página actual (esa siempre es el último nivel).
                      <span aria-disabled="true" className="truncate opacity-70">
                        {crumb.label}
                      </span>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      )}

      <DocumentsAvailability />
    </div>
  );
}
