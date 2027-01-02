import CardPageContainer from '@/app/dashboard/_components/CardPageContainer';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import { assertPagePermission } from '@/lib/authorization/assert-page-permission.server';
import TaxDetailsView from './_components/TaxDetailsView';

/**
 * Pantalla de Facturación (sección Pagos): los datos fiscales de la cuenta activa.
 *
 * Exige `BILLING.READ`. Capturar o editar pide además `BILLING.MANAGE`, que se decide dentro de la
 * pantalla y lo vuelve a validar el backend en cada `POST`/`PUT`.
 */
export default async function BillingPage() {
  await assertPagePermission('BILLING.READ');

  return (
    <PageContainer>
      <CardPageContainer>
      <div className="flex flex-col gap-6">
        <PageHeader {...DASHBOARD_PAGES.billing} />
        <TaxDetailsView />
      </div>
      </CardPageContainer>
    </PageContainer>
  );
}
