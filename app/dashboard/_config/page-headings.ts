import { DASHBOARD_NAVIGATION } from '@/lib/authorization/navigation-permissions';
import { DOCUMENTS_SECTIONS } from '../documents/_config/sections';

/** Título y descripción con que se presenta una pantalla del dashboard. */
export interface DashboardPageHeading {
  /** Título de la pantalla: el mismo texto que su entrada del menú lateral y su breadcrumb. */
  title: string;
  /** Una o dos frases sobre para qué sirve la pantalla. */
  description: string;
  /** Ruta fija de la pantalla, si la tiene (Administrar miembros depende de la organización). */
  href?: string;
  eyebrow?: string;
}

/**
 * Encabezado de cada pantalla del dashboard, compartido por la propia pantalla (`PageHeader`),
 * el menú lateral y el breadcrumb.
 *
 * Que los tres lean el mismo texto es lo que impide que una pantalla se llame "Miembros" en su
 * título y "Administrar miembros" en el menú. Los títulos que ya tenían dueño —el módulo de
 * documentos y el catálogo de permisos de navegación— se toman de ahí en vez de repetirse.
 *
 * El detalle de un documento no está: su título es el nombre del archivo.
 *
 * @example
 * ```tsx
 * <PageHeader {...DASHBOARD_PAGES.plans} />
 * ```
 */
export const DASHBOARD_PAGES = {
  documents: {
    title: DOCUMENTS_SECTIONS.list.label,
    href: DOCUMENTS_SECTIONS.list.href,
    description:
      'navigation.pages.documents',
  },
  documentCreate: {
    title: 'navigation.signatureFlow',
    href: DOCUMENTS_SECTIONS.create.href,
    description:
      'navigation.pages.documentCreate',
  },
  directory: {
    eyebrow: 'navigation.groups.management',
    title: DASHBOARD_NAVIGATION.directory.label,
    href: DASHBOARD_NAVIGATION.directory.href,
    description:
      'navigation.pages.directory',
  },
  plans: {
    eyebrow: 'navigation.groups.payments',
    title: DASHBOARD_NAVIGATION.plans.label,
    href: DASHBOARD_NAVIGATION.plans.href,
    description:
      'navigation.pages.plans',
  },
  subscriptions: {
    eyebrow: 'navigation.groups.payments',
    title: DASHBOARD_NAVIGATION.subscriptions.label,
    href: DASHBOARD_NAVIGATION.subscriptions.href,
    description:
      'navigation.pages.subscriptions',
  },
  billing: {
    eyebrow: 'navigation.groups.payments',
    title: DASHBOARD_NAVIGATION.billing.label,
    href: DASHBOARD_NAVIGATION.billing.href,
    description:
      'navigation.pages.billing',
  },
  personalInformation: {
    eyebrow: 'navigation.groups.settings',
    title: 'navigation.personalInformation',
    href: '/dashboard/personal-documents',
    description: 'navigation.pages.personalInformation',
  },
  identity: {
    eyebrow: 'navigation.groups.settings',
    title: 'navigation.identity',
    href: '/dashboard/personal-documents/identity',
    description:
      'navigation.pages.identity',
  },
  organizationInformation: {
    eyebrow: 'navigation.groups.organization',
    title: DASHBOARD_NAVIGATION.organizationInformation.label,
    href: DASHBOARD_NAVIGATION.organizationInformation.href,
    description:
      'navigation.pages.organizationInformation',
  },
  members: {
    eyebrow: 'navigation.groups.organization',
    title: DASHBOARD_NAVIGATION.members.label,
    description:
      'navigation.pages.members',
  },
  roles: {
    eyebrow: 'navigation.groups.organization',
    title: DASHBOARD_NAVIGATION.roles.label,
    href: DASHBOARD_NAVIGATION.roles.href,
    description:
      'navigation.pages.roles',
  },
} as const satisfies Record<string, DashboardPageHeading>;
