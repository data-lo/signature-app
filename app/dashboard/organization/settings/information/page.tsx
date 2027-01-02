import CardPageContainer from '@/app/dashboard/_components/CardPageContainer';
import { assertPagePermission } from '@/lib/authorization/assert-page-permission.server';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';

import OrganizationInformationView from './_components/OrganizationInformationView';

/**
 * Información de la organización activa.
 *
 * Exige `ORGANIZATION.READ` para entrar, el mismo permiso que pide el endpoint que la surte. Si
 * además se puede editar lo decide la vista con `ORGANIZATION.UPDATE`: quien sólo puede leer ve
 * la misma pantalla, sin formulario.
 */
export default async function OrganizationInformationPage() {
  await assertPagePermission('ORGANIZATION.READ');

  return (
    <CardPageContainer className="flex flex-col gap-6">
      <PageHeader {...DASHBOARD_PAGES.organizationInformation} />
      <OrganizationInformationView />
    </CardPageContainer>
  );
}
