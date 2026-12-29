import type { BillingAccess } from '@/lib/api/billing';
import type { AccountKind } from '@/lib/store/types/auth-store.types';

/** Pantalla a la que se manda a una organización sin plan: donde puede contratarlo. */
export const PLANS_ROUTE = '/dashboard/plans';

/**
 * Pantallas que una organización sin plan SÍ puede abrir.
 *
 * **Planes** permite contratar el plan de la organización.
 *
 * **La administración de la organización ya no entra.** Se permitía —miembros y permisos— con el
 * argumento de que administrar no es usar, pero la regla de producto es que una organización sin
 * plan no tenga más sección que Pagos: hasta contratar, no hay organización que administrar.
 */
export const ROUTES_AVAILABLE_WITHOUT_PLAN = [
  PLANS_ROUTE,
] as const;

/**
 * Indica si una ruta del dashboard se puede abrir aunque la organización activa no tenga plan.
 *
 * Compara por segmentos completos y no con un `startsWith` a secas, para que `/dashboard/plansX`
 * no cuente como `/dashboard/plans`.
 *
 * @param pathname - Ruta actual, tal como la devuelve `usePathname()`.
 * @returns `true` si es Planes o una subruta de ella.
 *
 * @example
 * ```ts
 * isRouteAvailableWithoutPlan('/dashboard/plans'); // true
 * isRouteAvailableWithoutPlan('/dashboard/organizations/org-1/members'); // false
 * isRouteAvailableWithoutPlan('/dashboard/documents/create'); // false
 * ```
 */
export function isRouteAvailableWithoutPlan(pathname: string): boolean {
  return ROUTES_AVAILABLE_WITHOUT_PLAN.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

/**
 * Indica si la cuenta activa es una organización que todavía no ha contratado ningún plan.
 *
 * **Se exige no tener plan (`currentPlanType === null`), no sólo no tener suscripción activa.** Las
 * organizaciones que ya existían nacieron con perfil Free y responden `hasActiveSubscription: false`
 * con plan `free`: si bastara con la suscripción, esta regla les quitaría de golpe el acceso que hoy
 * tienen. Una organización nueva, en cambio, nace sin `billing_profile` y el backend le responde sin
 * plan y con todas las acciones en `false`.
 *
 * Una cuenta personal nunca queda bloqueada por esta regla: sin perfil, el backend le responde el
 * plan gratuito, que es con lo que nace.
 *
 * @param accountType - Tipo de la cuenta activa.
 * @param billing - Estado comercial de esa cuenta, ya consultado.
 * @returns `true` si hay que bloquear las rutas operativas y mandar a Planes.
 *
 * @example
 * ```ts
 * isOrganizationWithoutPlan('ORGANIZATION', { ...billing, currentPlanType: null }); // true
 * isOrganizationWithoutPlan('PERSONAL', { ...billing, currentPlanType: null }); // false
 * ```
 */
export function isOrganizationWithoutPlan(
  accountType: AccountKind,
  billing: BillingAccess,
): boolean {
  return (
    accountType === 'ORGANIZATION' &&
    !billing.hasActiveSubscription &&
    billing.currentPlanType === null
  );
}
