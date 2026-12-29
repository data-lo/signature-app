import CardPageContainer from '@/app/dashboard/_components/CardPageContainer';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import { assertPagePermission } from '@/lib/authorization/assert-page-permission.server';
import PaymentServicesView from './_components/PaymentServicesView';
import OrganizationPlanNotice from './_components/OrganizationPlanNotice';

/**
 * Catálogo de planes contratables.
 *
 * Exige `BILLING.READ` para entrar, el mismo permiso que la pantalla de suscripciones: quien no
 * puede ver el plan de la cuenta tampoco tiene por qué ver lo que cuesta cambiarlo. Contratar es
 * otra cosa y pide `BILLING.MANAGE`, que se comprueba en el botón y, de verdad, en el endpoint de
 * checkout.
 */
export default async function PlansPage() {
  await assertPagePermission('BILLING.READ');

  return (
    <PageContainer>
      <CardPageContainer>
      <PageHeader className="mb-8" {...DASHBOARD_PAGES.plans} eyebrow="navigation.groups.payments" />

      <OrganizationPlanNotice />
      <PaymentServicesView />
      </CardPageContainer>
    </PageContainer>
  );
}
