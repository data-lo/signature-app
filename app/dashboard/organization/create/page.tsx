import PageContainer from '@/app/dashboard/_components/PageContainer';
import { PageHeader } from '@/components/page-header';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import CreateOrganizationForm from './_components/CreateOrganizationForm';

/**
 * Alta de una organización.
 *
 * El contenido arranca alineado a la izquierda del área principal, como el resto de pantallas del
 * dashboard, y se limita a un ancho legible (`max-w-150`, 600 px) en vez de centrarse: un
 * formulario corto centrado en un escritorio ancho parece flotar lejos del menú. En móvil ocupa
 * todo el ancho disponible.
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
      <div className="flex w-full max-w-150 flex-col gap-6">
        <PageHeader {...DASHBOARD_PAGES.createOrganization} />

        <CreateOrganizationForm />
      </div>
    </PageContainer>
  );
}
