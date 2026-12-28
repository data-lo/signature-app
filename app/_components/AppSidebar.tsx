'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building,
  CreditCard,
  ReceiptText,
  UserRound,
  IdCard,
  UsersRound,
  UserRoundPlus,
  RotateCw,
  Shield,
  type LucideIcon,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useOrganizationPlanAccess } from '@/lib/hooks/useOrganizationPlanAccess';
import { PLANS_ROUTE } from '@/lib/billing/organization-plan-access';
import type { AccountKind } from '@/lib/store/types/auth-store.types';
import type { PermissionKey } from '@/lib/authorization/authorization.types';
import { DASHBOARD_NAVIGATION } from '@/lib/authorization/navigation-permissions';
import { hasAnyPermission } from '@/lib/authorization/permissions';
import { usePermissions } from '@/lib/hooks/usePermissions';
import {
  DOCUMENTS_NAV_SECTIONS,
  DOCUMENTS_SECTIONS,
} from '@/app/dashboard/documents/_config/sections';
import { NAV_GROUP_LABELS } from '@/app/dashboard/_config/nav-groups';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import SidebarProfile from './SidebarProfile';
import { SUPPORT_WHATSAPP_CONTACT } from '@/app/_config/support-contact.config';
import { buildWhatsAppUrl } from '@/lib/whatsapp-url';
import { WhatsAppIcon } from '@/components/whatsapp-contact-button';
import { useKnownBillingAccess } from '@/lib/hooks/useBillingAccess';

/** Nombre de la marca: texto visible, tooltip y nombre accesible del enlace de inicio. */
export const BRAND_NAME = 'Firmalo';

/** El mismo isotipo que usan Login, Signup y Recuperar contraseña. */
export const BRAND_ISOTYPE_SRC = '/isotipo-firmalo.svg';

/**
 * Isotipo de Firmalo para la cabecera del menú, en un recuadro de 32 px que mide lo mismo que el
 * botón contraído (`size-8`): expandida o contraída, la marca ocupa el mismo lugar y no salta.
 *
 * En tema oscuro el recuadro lleva fondo blanco: el azul de marca (#3A5896) sobre la sidebar
 * oscura queda en ~2.6:1, por debajo del 3:1 que pide un elemento gráfico; sobre blanco supera
 * 7:1. En tema claro el fondo es transparente, como en Login.
 *
 * Es decorativo (`alt=""`): el nombre accesible lo pone el enlace.
 *
 * @returns El isotipo dentro de su recuadro.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <SidebarMenuButton size="lg"><BrandMark /><span>Firmalo</span></SidebarMenuButton>
 * ```
 */
export function BrandMark() {
  return (
    <span
      data-testid="brand-mark"
      className="flex size-8 shrink-0 items-center justify-center rounded-md dark:bg-white"
    >
      <Image
        src={BRAND_ISOTYPE_SRC}
        alt=""
        width={24}
        height={24}
        className="size-6 object-contain"
      />
    </span>
  );
}

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
  /**
   * Destino que depende de la organización activa. Lo necesitan las secciones renderizadas en el
   * servidor, que llevan el `organizationId` en la ruta porque el servidor no puede leer la
   * cuenta activa: vive en `localStorage`. Sólo se usa en grupos `orgOnly`, donde esa cuenta
   * existe por definición.
   */
  buildHref?: (organizationId: string) => string;
  /**
   * Capacidades que dan derecho a ver la entrada; basta con UNA. Las declara
   * `navigation-permissions.ts`, que es donde vive el mapa de sección → permiso; aquí sólo se
   * referencian, para que icono y permiso no acaben en dos verdades distintas.
   *
   * Omitirlo significa "visible para cualquiera con sesión", y sólo lo omiten las entradas del
   * perfil: son datos del propio usuario, no de la cuenta, y no hay permiso del catálogo que las
   * gobierne.
   */
  anyPermissions?: readonly PermissionKey[];
}

export interface NavGroup {
  /** Identidad estable del grupo; también sirve de `key` cuando no lleva encabezado. */
  key: string;
  /**
   * Encabezado del grupo, de `NAV_GROUP_LABELS` para que diga exactamente lo mismo en el menú y
   * en el primer nivel del breadcrumb de las subpáginas de Configuración y Organización.
   * Opcional: un grupo sin encabezado se pinta como entradas sueltas.
   */
  label?: string;
  items: NavItem[];
  /** Solo visible con una cuenta activa de tipo ORGANIZATION (mismo gate que InviteMemberModal). */
  orgOnly?: boolean;
  /**
   * Visible también para una organización sin plan. Sólo lo lleva Pagos, que es donde se
   * contrata: hasta que haya plan, no hay ninguna otra sección que ofrecer.
   */
  availableWithoutPlan?: boolean;
}

/**
 * Quita las barras finales de una ruta para compararla, salvo la raíz.
 *
 * @param pathname - Ruta tal como la entrega `usePathname()`.
 * @returns La misma ruta sin barras al final (`'/'` se queda igual).
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * normalizePathname('/dashboard/plans/'); // '/dashboard/plans'
 * ```
 */
export function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/**
 * Indica si una ruta es la de una entrada del menú o una pantalla anidada debajo de ella.
 *
 * Compara por segmentos completos: `/dashboard/plans` cubre `/dashboard/plans/checkout`, pero no
 * `/dashboard/plansX`. Es lo que hace que una ruta hija deje encendido a su padre en el menú.
 *
 * @param pathname - Ruta actual.
 * @param href - Destino de la entrada del menú.
 * @returns `true` si `pathname` es `href` o cuelga de él.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * isRouteWithin('/dashboard/documents/doc-1', '/dashboard/documents'); // true
 * isRouteWithin('/dashboard/directory', '/dashboard/documents'); // false
 * ```
 */
export function isRouteWithin(pathname: string, href: string): boolean {
  const current = normalizePathname(pathname);
  const target = normalizePathname(href);
  return current === target || current.startsWith(`${target}/`);
}

/**
 * Destino real de una entrada: el construido con la organización activa si la entrada lo
 * necesita y hay organización, o su `href` fijo si no.
 *
 * @param item - Entrada del menú.
 * @param organizationId - Organización de la cuenta activa, si la hay.
 * @returns La ruta a la que lleva el enlace.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * resolveNavItemHref(membersItem, 'org-1'); // '/dashboard/organizations/org-1/members'
 * ```
 */
export function resolveNavItemHref(
  item: NavItem,
  organizationId: string | null | undefined,
): string {
  return item.buildHref && organizationId
    ? item.buildHref(organizationId)
    : item.href;
}

/**
 * Elige la ÚNICA entrada que se marca activa para la ruta actual.
 *
 * Varias entradas pueden reclamar una misma ruta —"Información personal" cubre su sub-árbol y
 * "Identidad y firma" vive dentro de él—; gana la de destino más largo, que es la más
 * específica. Así una ruta anidada enciende a su padre sólo cuando no tiene entrada propia, y
 * nunca quedan dos encendidas a la vez.
 *
 * @param groups - Grupos visibles del menú (ya filtrados por `visibleNavGroups`).
 * @param pathname - Ruta actual.
 * @param organizationId - Organización de la cuenta activa, para las entradas con `buildHref`.
 * @returns La etiqueta de la entrada activa, o `null` si la ruta no pertenece a ninguna.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * resolveActiveNavItemLabel(NAV_GROUPS, '/dashboard/personal-documents/identity', null);
 * // 'Identidad y firma'
 * ```
 */
export function resolveActiveNavItemLabel(
  groups: NavGroup[],
  pathname: string,
  organizationId: string | null | undefined,
): string | null {
  let best: { label: string; length: number } | null = null;
  for (const item of groups.flatMap((group) => group.items)) {
    if (!item.isActive(pathname)) continue;
    const length = resolveNavItemHref(item, organizationId).length;
    if (!best || length > best.length) best = { label: item.label, length };
  }
  return best?.label ?? null;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    /**
     * Gestión: lo operativo del día a día, Documentos y Directorio, bajo un encabezado como el de
     * Pagos y Configuración. Antes eran dos grupos sin encabezado, uno por entrada.
     *
     * Cada entrada conserva su permiso: el grupo sólo desaparece si el rol no ve ninguna de las
     * dos. Sin `orgOnly` (las usan cuentas personales y organizaciones) y sin
     * `availableWithoutPlan` (una organización sin plan no las ve, como antes).
     */
    key: 'management',
    label: NAV_GROUP_LABELS.management,
    items: [
      // Nombres y rutas salen de la configuración compartida del módulo, la misma que usa
      // DashboardBreadcrumbs. Una sola entrada: el módulo entero se representa con "Documentos".
      // El alta dejó de ser una entrada hermana —se entra por el botón de la propia pantalla— y
      // por eso no está en DOCUMENTS_NAV_SECTIONS.
      ...DOCUMENTS_NAV_SECTIONS.map((section) => ({
        label: section.label,
        href: section.href,
        icon: section.icon,
        // La entrada marca todo su sub-árbol, no sólo su propia ruta: el alta y el detalle de un
        // documento son pantallas del módulo, y dejar "Documentos" apagado mientras se está
        // dentro de él haría parecer que se salió de la sección.
        isActive: (pathname: string) => isRouteWithin(pathname, section.href),
        anyPermissions: DASHBOARD_NAVIGATION.documents.anyPermissions,
      })),
      // En organizaciones la decide `DIRECTORY.READ`.
      {
        label: DASHBOARD_PAGES.directory.title,
        href: DASHBOARD_PAGES.directory.href,
        icon: UsersRound,
        isActive: (pathname: string) =>
          isRouteWithin(pathname, DASHBOARD_NAVIGATION.directory.href),
        anyPermissions: DASHBOARD_NAVIGATION.directory.anyPermissions,
      },
    ],
  },
  {
    key: 'payments',
    label: NAV_GROUP_LABELS.payments,
    availableWithoutPlan: true,
    items: [
      {
        label: DASHBOARD_PAGES.plans.title,
        href: DASHBOARD_PAGES.plans.href,
        icon: CreditCard,
        isActive: (pathname) => isRouteWithin(pathname, '/dashboard/plans'),
        anyPermissions: DASHBOARD_NAVIGATION.plans.anyPermissions,
      },
      {
        label: DASHBOARD_PAGES.subscriptions.title,
        href: DASHBOARD_PAGES.subscriptions.href,
        icon: RotateCw,
        isActive: (pathname) =>
          isRouteWithin(pathname, '/dashboard/subscriptions'),
        anyPermissions: DASHBOARD_NAVIGATION.subscriptions.anyPermissions,
      },
      {
        label: DASHBOARD_PAGES.billing.title,
        href: DASHBOARD_PAGES.billing.href,
        icon: ReceiptText,
        isActive: (pathname) => isRouteWithin(pathname, '/dashboard/billing'),
        anyPermissions: DASHBOARD_NAVIGATION.billing.anyPermissions,
      },
    ],
  },
  {
    key: 'settings',
    label: NAV_GROUP_LABELS.settings,
    items: [
      {
        label: DASHBOARD_PAGES.personalInformation.title,
        href: DASHBOARD_PAGES.personalInformation.href,
        icon: UserRound,
        // Su sub-árbol incluye "Identidad y firma", que tiene entrada propia: ahí gana la
        // entrada más específica (ver `resolveActiveNavItemLabel`).
        isActive: (pathname) =>
          isRouteWithin(pathname, '/dashboard/personal-documents'),
      },
      {
        label: DASHBOARD_PAGES.identity.title,
        href: DASHBOARD_PAGES.identity.href,
        icon: IdCard,
        isActive: (pathname) =>
          isRouteWithin(pathname, '/dashboard/personal-documents/identity'),
      },
    ],
  },
  {
    key: 'organization',
    label: NAV_GROUP_LABELS.organization,
    orgOnly: true,
    /**
     * Sin `availableWithoutPlan`: una organización sin plan no ve esta sección. Estuvo visible
     * —administrar no es usar, y el backend nunca condicionó esos endpoints al plan—, pero la
     * regla de producto es que hasta contratar no haya más sección que Pagos. Quien crea una
     * organización administra su equipo en cuanto la activa, no antes.
     */
    items: [
      {
        label: DASHBOARD_PAGES.organizationInformation.title,
        href: DASHBOARD_PAGES.organizationInformation.href,
        icon: Building,
        isActive: (pathname) =>
          isRouteWithin(
            pathname,
            '/dashboard/organization/settings/information',
          ),
        anyPermissions:
          DASHBOARD_NAVIGATION.organizationInformation.anyPermissions,
      },
      {
        label: DASHBOARD_PAGES.members.title,
        // Respaldo inerte: este grupo es `orgOnly`, así que `buildHref` siempre tiene con qué
        // construir el destino real.
        href: '/dashboard/documents',
        buildHref: (organizationId) =>
          `/dashboard/organizations/${organizationId}/members`,
        icon: UserRoundPlus,
        isActive: (pathname) =>
          /^\/dashboard\/organizations\/[^/]+\/members(\/|$)/.test(
            normalizePathname(pathname),
          ),
        anyPermissions: DASHBOARD_NAVIGATION.members.anyPermissions,
      },
      {
        label: DASHBOARD_PAGES.roles.title,
        href: DASHBOARD_PAGES.roles.href,
        icon: Shield,
        isActive: (pathname) =>
          isRouteWithin(pathname, '/dashboard/organization/settings/roles'),
        anyPermissions: DASHBOARD_NAVIGATION.roles.anyPermissions,
      },
    ],
  },
];

/**
 * Filtra el menú para la cuenta activa: primero por permisos, después por contexto.
 *
 * **Los permisos mandan sobre todo lo demás.** Una entrada cuyo permiso no se tiene desaparece,
 * venga de donde venga el grupo y esté el plan contratado o no: es lo único que responde "¿esto
 * es tuyo?". Un grupo que se queda sin entradas visibles no se pinta — un encabezado solo, sin
 * nada debajo, sólo informa de que existe algo a lo que no se llega.
 *
 * Después siguen los dos filtros que ya había, que no hablan de permisos sino de contexto: los
 * grupos de organización sólo aparecen con una organización activa, y si esa organización todavía
 * no tiene plan queda sólo el marcado `availableWithoutPlan` —Pagos, donde lo contrata—, porque
 * el resto de rutas mandaría de vuelta a Planes. Mientras se consulta el plan
 * (`lockedWithoutPlan` en `false`) se muestra todo, para que el menú no se reacomode con cada
 * cambio de cuenta.
 *
 * Una lista de permisos VACÍA esconde todo lo que exija alguno. Es el estado del cambio de cuenta
 * a medio hacer, y fallar cerrado es justo lo que evita enseñar por un instante el menú de la
 * cuenta anterior.
 *
 * @param groups - Todos los grupos del menú.
 * @param options.accountType - Tipo de la cuenta activa; `undefined` mientras se resuelve.
 * @param options.lockedWithoutPlan - Si la cuenta activa es una organización sin plan.
 * @param options.permissions - Permisos efectivos de la cuenta activa.
 * @returns Los grupos visibles, con sus entradas ya filtradas y en su orden original.
 *
 * @example
 * ```ts
 * visibleNavGroups(NAV_GROUPS, {
 *   accountType: 'ORGANIZATION',
 *   lockedWithoutPlan: false,
 *   permissions: ['DOCUMENT.READ_OWN'],
 * }); // sólo Gestión, con Documentos
 * ```
 */
export function visibleNavGroups(
  groups: NavGroup[],
  {
    accountType,
    lockedWithoutPlan,
    permissions,
  }: {
    accountType: AccountKind | undefined;
    lockedWithoutPlan: boolean;
    permissions: readonly PermissionKey[];
  },
): NavGroup[] {
  return groups
    .filter((group) => !group.orgOnly || accountType === 'ORGANIZATION')
    .filter((group) => !lockedWithoutPlan || group.availableWithoutPlan)
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          !item.anyPermissions ||
          hasAnyPermission(permissions, item.anyPermissions),
      ),
    }))
    .filter((group) => group.items.length > 0);
}

export default function AppSidebar() {
  const t = useTranslations();
  const pathname = usePathname();
  const activeAccount = useAuthStore((state) => state.activeAccount);
  const billing = useKnownBillingAccess(activeAccount?.id);
  const lockedWithoutPlan = useOrganizationPlanAccess() === 'locked';
  const { authorization } = usePermissions();

  const navGroups = visibleNavGroups(NAV_GROUPS, {
    accountType: activeAccount?.accountType,
    lockedWithoutPlan,
    permissions: authorization?.permissions ?? [],
  });
  // Una sola entrada activa, la más específica para la ruta actual. Sale de `usePathname()`, así
  // que se recalcula al navegar con `<Link>` y ya viene resuelta al recargar.
  const activeItemLabel = resolveActiveNavItemLabel(
    navGroups,
    pathname,
    activeAccount?.organizationId,
  );

  return (
    <Sidebar collapsible={/^\/dashboard\/documents\/(?!create$)[^/]+$/.test(pathname) ? "offcanvas" : "icon"}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              // Con la barra contraída el texto desaparece: el tooltip y el `aria-label` del
              // enlace siguen diciendo "Firmalo".
              tooltip={BRAND_NAME}
              className="group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:justify-center"
              // La marca lleva al inicio del producto: el listado de documentos. Antes apuntaba
              // al alta, cuando crear era una entrada de menú por derecho propio.
              render={
                <Link
                  aria-label={BRAND_NAME}
                  href={
                    lockedWithoutPlan
                      ? PLANS_ROUTE
                      : DOCUMENTS_SECTIONS.list.href
                  }
                />
              }
            >
              <BrandMark />
              {/**
               * `hidden` (display: none) al contraer, no sólo recortado por el ancho del botón:
               * así no asoma media palabra durante la transición ni queda texto superpuesto al
               * isotipo.
               */}
              <span
                aria-hidden
                className="font-heading font-semibold group-data-[collapsible=icon]:hidden"
              >
                {BRAND_NAME}
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      {/* Las entradas se desplazan por su cuenta cuando no caben en la altura de la ventana; la
        marca arriba y la cuenta y "Cerrar sesión" abajo quedan siempre visibles. Contraída,
        `SidebarContent` pasa a `overflow-hidden` (para que los textos que se ocultan no dejen
        barra horizontal), y en una pantalla baja los íconos que no cabían quedaban fuera de
        alcance: se reabre sólo el eje vertical. */}
      <SidebarContent className="group-data-[collapsible=icon]:overflow-y-auto">
        {navGroups.map((group) => (
          <SidebarGroup key={group.key}>
            {group.label && (
              <SidebarGroupLabel className="uppercase tracking-wider text-[#767d89] dark:text-[#a6afbd]">{t(group.label as never)}</SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              {/* `SidebarMenu` trae `gap-0`: dos entradas seguidas quedaban pegadas, y con una
                activa y la otra en hover los dos fondos se tocaban. Se nota sobre todo en Gestión,
                que antes eran dos grupos sueltos separados por el `p-2` de cada `SidebarGroup`.
                `gap-1` es el mismo espaciado que usa `SidebarMenuSub` y vale para todos los
                grupos por igual; contraída, los íconos de `size-8` siguen cabiendo. */}
              <SidebarMenu className="gap-1">
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton
                      className="h-10 rounded-md px-3 text-sm hover:text-sidebar-accent-foreground data-active:text-sidebar-accent-foreground [&>svg]:size-[18px] group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:[&>span]:hidden group-data-[collapsible=icon]:[&>svg]:size-5"
                      isActive={item.label === activeItemLabel}
                      tooltip={t(item.label as never)}
                      render={
                        <Link
                          href={resolveNavItemHref(
                            item,
                            activeAccount?.organizationId,
                          )}
                          aria-current={
                            item.label === activeItemLabel ? 'page' : undefined
                          }
                        />
                      }
                    >
                      <item.icon />
                      <span>{t(item.label as never)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-3 border-t border-sidebar-border pt-4">
        {billing && (
          <div className="rounded-md border border-sidebar-border bg-muted/40 p-3 group-data-[collapsible=icon]:hidden">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('navigation.availability.balance')}</p>
            <div className="mt-2 grid grid-cols-2">
              <div className="min-w-0 pr-3">
                <p className="text-lg font-semibold leading-tight tabular-nums">{billing.credits.document.available}</p>
                <p className="text-xs text-muted-foreground">{t('navigation.availability.documentsLabel')}</p>
              </div>
              <div className="min-w-0 border-l border-sidebar-border pl-3">
                <p className="text-lg font-semibold leading-tight tabular-nums">{billing.credits.biometric.available}</p>
                <p className="text-xs text-muted-foreground">{t('navigation.availability.biometricLabel')}</p>
              </div>
            </div>
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-10 rounded-md px-3 text-sm text-[#505660] hover:bg-emerald-50 hover:text-emerald-700 dark:text-[#a6afbd] dark:hover:bg-emerald-950 dark:hover:text-emerald-300 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:[&>span]:hidden group-data-[collapsible=icon]:[&>svg]:size-5"
              tooltip={t('navigation.supportTooltip')}
              render={
                <a
                  href={buildWhatsAppUrl(SUPPORT_WHATSAPP_CONTACT.baseUrl, SUPPORT_WHATSAPP_CONTACT.phoneNumber, SUPPORT_WHATSAPP_CONTACT.message) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t('navigation.supportTooltip')}
                />
              }
            >
              <WhatsAppIcon className="text-emerald-600 dark:text-emerald-400" />
              <span>{t('navigation.support')}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarProfile />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
