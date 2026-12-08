import { renderWithProviders, screen } from '@/test-utils';
import DashboardBreadcrumbs from './DashboardBreadcrumbs';
import { useDocumentDetail } from '../documents/[documentId]/_hooks/useDocumentDetail';
import { NAV_GROUP_LABELS } from '../_config/nav-groups';
import { DASHBOARD_PAGES } from '../_config/page-headings';

const mockUsePathname = jest.fn();

jest.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}));
jest.mock('../documents/[documentId]/_hooks/useDocumentDetail');

const mockedUseDocumentDetail = useDocumentDetail as jest.Mock;

describe('DashboardBreadcrumbs', () => {
  beforeEach(() => {
    mockedUseDocumentDetail.mockReturnValue({ data: undefined });
  });

  /**
   * Las páginas principales ya las ubica el menú lateral y las nombra su encabezado: un
   * breadcrumb de un nivel ("Documentos") o encabezado por un agrupador ("Pagos / Planes") sólo
   * repetía eso.
   */
  describe('páginas principales', () => {
    it.each([
      '/dashboard/documents',
      '/dashboard/directory',
      '/dashboard/plans',
      '/dashboard/subscriptions',
      '/dashboard/personal-documents',
      '/dashboard/organization/settings/information',
      '/dashboard/organization/settings/roles',
      '/dashboard/organization/settings/permissions',
      '/dashboard/organization/create',
    ])('en %s no muestra breadcrumb', (pathname) => {
      mockUsePathname.mockReturnValue(pathname);

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(
        screen.queryByRole('navigation', { name: 'breadcrumb' }),
      ).not.toBeInTheDocument();
    });

    it('en el listado de documentos no consulta ningún documento', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(mockedUseDocumentDetail).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ enabled: false }),
      );
    });

    /**
     * Ocultar el breadcrumb no se lleva el saldo: el indicador y "Comprar documentos" siguen en la
     * barra aunque no haya jerarquía que mostrar.
     */
    it('conserva el acceso para comprar documentos', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(
        screen.getByRole('link', { name: 'Comprar documentos' }),
      ).toHaveAttribute('href', '/dashboard/subscriptions');
    });

    it('en una ruta desconocida también conserva el saldo, sin breadcrumb', () => {
      mockUsePathname.mockReturnValue('/dashboard/unknown-route');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(
        screen.queryByRole('navigation', { name: 'breadcrumb' }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Comprar documentos' }),
      ).toBeInTheDocument();
    });
  });

  describe('páginas de detalle o subordinadas', () => {
    it('en el detalle de un documento muestra "Documentos / [nombre]" con el padre enlazado al listado', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents/doc-1');
      mockedUseDocumentDetail.mockReturnValue({
        data: { fileName: 'contrato.pdf' },
      });

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(screen.getByRole('link', { name: 'Documentos' })).toHaveAttribute(
        'href',
        '/dashboard/documents',
      );
      expect(screen.getByText('contrato.pdf')).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('mientras el documento no cargó, muestra una etiqueta genérica en vez del id crudo', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents/doc-1');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(screen.getByText('Detalle del documento')).toBeInTheDocument();
      expect(screen.queryByText('doc-1')).not.toBeInTheDocument();
    });

    it('en el alta muestra "Documentos / Crear documento", con el padre enlazado al listado', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents/create');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(screen.getByRole('link', { name: 'Documentos' })).toHaveAttribute(
        'href',
        '/dashboard/documents',
      );
      expect(screen.getByText('Crear documento')).toHaveAttribute(
        'aria-current',
        'page',
      );

      // `/create` es un solo segmento bajo /dashboard/documents, así que también encaja en el
      // patrón del detalle: no debe dispararse ningún GET /document/:id.
      expect(mockedUseDocumentDetail).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ enabled: false }),
      );
    });

    /** Tres niveles: el módulo, la pantalla padre —que sí es una página real— y la actual. */
    it('en Identidad y firma muestra "Configuración / Información personal / Identidad y firma"', () => {
      mockUsePathname.mockReturnValue('/dashboard/personal-documents/identity');

      renderWithProviders(<DashboardBreadcrumbs />);

      // El módulo no es clickeable: no tiene pantalla propia a la que llevar.
      expect(screen.getByText('Configuración')).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(
        screen.queryByRole('link', { name: 'Configuración' }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Información personal' }),
      ).toHaveAttribute('href', '/dashboard/personal-documents');
      expect(screen.getByText('Identidad y firma')).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    /**
     * La ruta de Administrar miembros lleva el id de la organización, así que no puede entrar en
     * el mapa estático y se resuelve por patrón.
     */
    it('resuelve por patrón Administrar miembros, con el id en la ruta', () => {
      mockUsePathname.mockReturnValue('/dashboard/organizations/org-1/members');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(screen.getByText('Organización')).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByText('Administrar miembros')).toHaveAttribute(
        'aria-current',
        'page',
      );
      // El id de la organización es plomería de la ruta, no un nivel que el usuario reconozca.
      expect(screen.queryByText('org-1')).not.toBeInTheDocument();
    });

    it('acompaña al breadcrumb con el acceso para comprar documentos', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents/create');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(
        screen.getByRole('navigation', { name: 'breadcrumb' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Comprar documentos' }),
      ).toHaveAttribute('href', '/dashboard/subscriptions');
    });
  });

  /**
   * Los nombres salen de la misma configuración que rotula el menú lateral y los títulos de cada
   * pantalla, así que renombrar una en un sitio no deja las otras con el nombre viejo.
   */
  it('usa los mismos nombres que el menú lateral y los encabezados', () => {
    mockUsePathname.mockReturnValue('/dashboard/personal-documents/identity');

    renderWithProviders(<DashboardBreadcrumbs />);

    expect(screen.getByText(NAV_GROUP_LABELS.settings)).toBeInTheDocument();
    expect(
      screen.getByText(DASHBOARD_PAGES.personalInformation.title),
    ).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_PAGES.identity.title)).toBeInTheDocument();
  });
});
