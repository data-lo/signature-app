import CardPageContainer from '@/app/dashboard/_components/CardPageContainer';
import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import CreateOrganizationForm from './_components/CreateOrganizationForm';

/**
 * Alta de una organización.
 *
 * Comparte el ancho de las demás pantallas basadas en tarjetas.
 *
 * @returns La pantalla con su encabezado y el formulario.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * // app/dashboard/organization/create/page.tsx → /dashboard/organization/create
 * ```
 */
export default function CreateOrganizationPage() {
  return (
    <PageContainer>
      <CardPageContainer className="flex flex-col gap-6">
        <PageHeader {...DASHBOARD_PAGES.createOrganization} />

        <CreateOrganizationForm />
      </CardPageContainer>
    </PageContainer>
  );
}
