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
      'Consulta y da seguimiento a los documentos que creaste o en los que participas.',
  },
  documentCreate: {
    title: DOCUMENTS_SECTIONS.create.label,
    href: DOCUMENTS_SECTIONS.create.href,
    description:
      'Carga tu documento, agrega a los participantes y envíalo a firma.',
  },
  directory: {
    title: DASHBOARD_NAVIGATION.directory.label,
    href: DASHBOARD_NAVIGATION.directory.href,
    description:
      'Guarda contactos para reutilizarlos al configurar firmantes o testigos.',
  },
  plans: {
    title: DASHBOARD_NAVIGATION.plans.label,
    href: DASHBOARD_NAVIGATION.plans.href,
    description:
      'Elige el servicio que mejor se ajuste a tus necesidades de firma de documentos.',
  },
  subscriptions: {
    title: DASHBOARD_NAVIGATION.subscriptions.label,
    href: DASHBOARD_NAVIGATION.subscriptions.href,
    description:
      'Consulta el estado de tu plan, lo que incluye y los documentos que te quedan.',
  },
  billing: {
    title: DASHBOARD_NAVIGATION.billing.label,
    href: DASHBOARD_NAVIGATION.billing.href,
    description:
      'Consulta y actualiza los datos fiscales con los que se emiten las facturas de esta cuenta.',
  },
  personalInformation: {
    title: 'Información personal',
    href: '/dashboard/personal-documents',
    description: 'Revisa los datos de tu cuenta y cambia tu contraseña.',
  },
  identity: {
    title: 'Identidad y firma',
    href: '/dashboard/personal-documents/identity',
    description:
      'Verifica tu identidad y registra tu firma para firmar documentos de manera simple.',
  },
  organizationInformation: {
    title: DASHBOARD_NAVIGATION.organizationInformation.label,
    href: DASHBOARD_NAVIGATION.organizationInformation.href,
    description:
      'Consulta y actualiza los datos con los que tu organización se identifica dentro y fuera de Firmalo.',
  },
  members: {
    title: DASHBOARD_NAVIGATION.members.label,
    description:
      'Administra los miembros de tu organización, sus roles y su acceso. Los permisos de cada persona son los de su rol.',
  },
  roles: {
    title: DASHBOARD_NAVIGATION.roles.label,
    href: DASHBOARD_NAVIGATION.roles.href,
    description:
      'Administra los roles de tu organización. Los roles personalizados sólo usan los permisos técnicos del catálogo.',
  },
  createOrganization: {
    title: 'Crear organización',
    href: '/dashboard/organization/create',
    description:
      'Crea un espacio de trabajo para colaborar con tu equipo y gestionar sus documentos.',
  },
} as const satisfies Record<string, DashboardPageHeading>;
