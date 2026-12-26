import { renderWithProviders, screen } from '@/test-utils';
import DashboardBreadcrumbs from './DashboardBreadcrumbs';
import { useDocumentDetail } from '../documents/[documentId]/_hooks/useDocumentDetail';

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

  describe('páginas principales', () => {
    it.each([
      '/dashboard/documents',
      '/dashboard/directory',
      '/dashboard/plans',
      '/dashboard/subscriptions',
      '/dashboard/billing',
      '/dashboard/personal-documents',
      '/dashboard/personal-documents/identity',
      '/dashboard/organizations/org-1/members',
      '/dashboard/organizations/org-2/members',
      '/dashboard/organization/settings/information',
      '/dashboard/organization/settings/roles',
      '/dashboard/organization/settings/permissions',
      '/dashboard/organization/create',
    ])('en %s oculta la barra superior', (pathname) => {
      mockUsePathname.mockReturnValue(pathname);

      const { container } = renderWithProviders(<DashboardBreadcrumbs />);

      expect(container).toBeEmptyDOMElement();
    });

    it('en el listado de documentos no consulta ningún documento', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(mockedUseDocumentDetail).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ enabled: false }),
      );
    });

    it('no muestra el acceso de compra en la barra', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(
        screen.queryByRole('link', { name: 'Comprar documentos' }),
      ).not.toBeInTheDocument();
    });

    it('en una ruta desconocida no muestra la barra', () => {
      mockUsePathname.mockReturnValue('/dashboard/unknown-route');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(
        screen.queryByRole('navigation', { name: 'breadcrumb' }),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Comprar documentos' })).not.toBeInTheDocument();
    });
  });

  describe('páginas de detalle o subordinadas', () => {
    it('mantiene la barra fija debajo del menú móvil', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents/create');
      const { container } = renderWithProviders(<DashboardBreadcrumbs />);
      expect(container.firstChild).toHaveClass('sticky', 'top-16', 'md:top-0', 'bg-background', 'border-b');
    });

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

    it('en el alta muestra "Documentos / Flujo de firma", con el padre enlazado al listado', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents/create');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(screen.getByRole('link', { name: 'Documentos' })).toHaveAttribute(
        'href',
        '/dashboard/documents',
      );
      expect(screen.getByText('Flujo de firma')).toHaveAttribute(
        'aria-current',
        'page',
      );

      // `/create` es un solo segmento bajo /dashboard/documents, así que también encaja en el
      // patrón del detalle: no debe dispararse ningún GET /signing-workflows/:workflowId.
      expect(mockedUseDocumentDetail).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ enabled: false }),
      );
    });

    it('muestra el breadcrumb sin el acceso de compra', () => {
      mockUsePathname.mockReturnValue('/dashboard/documents/create');

      renderWithProviders(<DashboardBreadcrumbs />);

      expect(
        screen.getByRole('navigation', { name: 'breadcrumb' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'Comprar documentos' }),
      ).not.toBeInTheDocument();
    });
  });

});
