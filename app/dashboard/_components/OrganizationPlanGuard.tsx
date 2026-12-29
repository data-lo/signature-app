'use client';

import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import {
  PLANS_ROUTE,
  isRouteAvailableWithoutPlan,
} from '@/lib/billing/organization-plan-access';
import { useOrganizationPlanAccess } from '@/lib/hooks/useOrganizationPlanAccess';

/**
 * Estado de espera mientras se sabe si la cuenta activa puede abrir la ruta.
 *
 * @returns Un indicador de carga accesible, sin nada del contenido protegido.
 *
 * @example
 * ```tsx
 * <PlanAccessLoader />
 * ```
 */
function PlanAccessLoader() {
  const t = useTranslations('navigation.planGuard');
  return (
    <div
      role="status"
      aria-label={t('checking')}
      className="flex flex-1 items-center justify-center p-8 text-muted-foreground"
    >
      <Loader2 className="size-5 animate-spin" aria-hidden />
    </div>
  );
}

/**
 * Protege las rutas operativas del dashboard hasta que la organización activa contrate un plan.
 *
 * Tres casos:
 *
 * - **Planes** se muestra siempre.
 * - **Cualquier otra ruta** espera a conocer el estado comercial de la cuenta activa y, mientras
 *   tanto, no muestra su contenido: pintarlo para esconderlo medio segundo después dejaría ver —y
 *   pulsar— lo que no se puede usar.
 * - **Una organización sin plan** que intenta abrir cualquier otra ruta —documentos y firmas, y
 *   desde esta historia también la sección Organización— se manda a Planes. Es lo que cierra el
 *   acceso por URL a lo que ya no aparece en el menú.
 *
 * Cambiar de cuenta en el selector resetea el estado comercial de la cuenta destino (ver
 * `useSwitchActiveAccount`), así que esta guarda vuelve a esperar y decide con la respuesta nueva:
 * pasar de una organización sin plan a la cuenta personal restaura los accesos de su plan.
 *
 * Es experiencia de usuario, no autorización: el backend responde a una organización sin plan todas
 * las acciones en `false` y las vuelve a comprobar en cada endpoint protegido.
 *
 * @param props.children - Contenido de la ruta.
 * @returns El contenido, un indicador de carga o nada mientras se redirige.
 *
 * @example
 * ```tsx
 * <OrganizationPlanGuard>{children}</OrganizationPlanGuard>
 * ```
 */
export default function OrganizationPlanGuard({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const access = useOrganizationPlanAccess();
  const routeAvailableWithoutPlan = isRouteAvailableWithoutPlan(pathname);

  useEffect(() => {
    if (access === 'locked' && !routeAvailableWithoutPlan) {
      router.replace(PLANS_ROUTE);
    }
  }, [access, routeAvailableWithoutPlan, router]);

  if (routeAvailableWithoutPlan) {
    return <>{children}</>;
  }

  if (access !== 'unlocked') {
    return <PlanAccessLoader />;
  }

  return <>{children}</>;
}
