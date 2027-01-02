import { translate } from '@/lib/i18n/global-translator';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '@/test-utils';
import DocumentsView, { DOCUMENTS_LOAD_ERROR_MESSAGE as DOCUMENTS_LOAD_ERROR_MESSAGE_KEY } from './DocumentsView';
import { useDocuments } from '../_hooks/useDocuments';
import { DocumentStatus, DocumentView } from '@/lib/enums/document';
import { act } from '@testing-library/react';
import { useState } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { DASHBOARD_PAGES } from '@/app/dashboard/_config/page-headings';
import { SigningCredentialStatus } from '@/lib/enums/identity';

const DOCUMENTS_LOAD_ERROR_MESSAGE = translate(DOCUMENTS_LOAD_ERROR_MESSAGE_KEY);

jest.mock('../_hooks/useDocuments');
const restoreMutate = jest.fn();
jest.mock('../_hooks/useRestoreArchivedDocument', () => ({
  useRestoreArchivedDocument: () => ({
    mutate: restoreMutate,
    isPending: false,
    variables: undefined,
  }),
}));
jest.mock('../_hooks/useDownloadDocument', () => ({
  useDownloadDocument: () => ({
    mutate: jest.fn(),
    isPending: false,
    variables: undefined,
  }),
}));
jest.mock('../[documentId]/_hooks/useDocumentDetail', () => ({
  useDocumentDetail: () => ({ data: undefined, isLoading: false }),
}));

const push = jest.fn();
const searchParams = new URLSearchParams();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => searchParams,
}));

const mockedUseDocuments = useDocuments as jest.Mock;

/** Los filtros con los que se hizo la última consulta. */
function lastFilters() {
  const calls = mockedUseDocuments.mock.calls;
  return calls[calls.length - 1][0].filters;
}

describe('DocumentsView', () => {
  beforeEach(() => {
    push.mockReset();
    searchParams.delete('view');
    mockedUseDocuments.mockReset();
    mockedUseDocuments.mockReturnValue({
      data: {
        items: [],
        pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
      },
      isLoading: false,
      isError: false,
    });
  });

  /**
   * Historia "Unificar listado de documentos": lo que antes eran tres rutas hermanas —"Por
   * firmar", "Enviados para firma" y "Completados"— es una sola pantalla, y la sección pasó a ser
   * el filtro `view`.
   */
  /**
   * Historia "Configuración predeterminada del filtro de documentos": la pantalla abre en
   * "Todos", sin recorte de participación y sin filtro de estado, para que la lista inicial traiga
   * los documentos de todos los estados sin que el usuario toque nada.
   */
  it('abre en "Todos", sin recorte ni filtro de estado', () => {
    renderWithProviders(<DocumentsView />);

    expect(screen.getByRole('tab', { name: 'Todos' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(lastFilters().view).toBe(DocumentView.All);
    expect(lastFilters().statuses).toEqual([]);
  });

  /**
   * Las rutas de las secciones anteriores redirigen aquí con su recorte en `?view=` (ver
   * `next.config.ts`): quien llegue por un enlace guardado tiene que ver lo que iba a ver, no una
   * lista genérica.
   */
  it('respeta el recorte que llega en la URL', () => {
    searchParams.set('view', DocumentView.Completed);

    renderWithProviders(<DocumentsView />);

    expect(lastFilters().view).toBe(DocumentView.Completed);
    expect(screen.getByRole('tab', { name: 'Completados' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  /**
   * `?view=created_by_me` (la vieja "Enviados para firma" y el enlace tras enviar un documento) ya
   * no es una pestaña: abre "Todos" con el filtro "Creados por mí" encendido.
   */
  it('traduce el enlace viejo "creados por mí" al filtro combinable', () => {
    searchParams.set('view', DocumentView.CreatedByMe);

    renderWithProviders(<DocumentsView />);

    expect(lastFilters().view).toBe(DocumentView.All);
    expect(lastFilters().createdByMe).toBe(true);
    expect(
      screen.getByRole('button', { name: /quitar filtro: creados por mí/i }),
    ).toBeInTheDocument();
  });

  /** Un `view` inventado en la barra de direcciones no rompe la pantalla: se ignora. */
  it('ignora un recorte desconocido y abre con el de por omisión', () => {
    searchParams.set('view', 'inventado');

    renderWithProviders(<DocumentsView />);

    expect(lastFilters().view).toBe(DocumentView.All);
  });

  it('busca por nombre del documento o participante con una sola caja', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);

    await user.type(
      screen.getByRole('searchbox', {
        name: /buscar por documento o participante/i,
      }),
      'contrato',
    );

    await waitFor(() => expect(lastFilters().search).toBe('contrato'));
  });

  /**
   * El diseño pide que cada selección actualice la lista sola: no hay botón "Aplicar" ni
   * borrador que confirmar.
   */
  it('aplica un filtro en cuanto se elige, sin botón de aplicar', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);

    await user.click(screen.getByRole('button', { name: /filtros/i }));
    const panel = await screen.findByRole('dialog');
    expect(
      within(panel).queryByRole('button', { name: /^aplicar$|^aceptar$/i }),
    ).not.toBeInTheDocument();

    await user.click(within(panel).getByRole('checkbox', { name: 'Solo creados por mí' }));

    await waitFor(() => expect(lastFilters().createdByMe).toBe(true));
    expect(lastFilters().view).toBe(DocumentView.All);
  });

  /**
   * Historia "Actualizar la bandeja de documentos": las pestañas son las vistas, y cada una se
   * combina con la búsqueda y los filtros en vez de reemplazarlos.
   */
  /** Historia "Recordar la vista seleccionada en Documentos". */
  describe('recordar la vista', () => {
    function activate(accountId: string) {
      act(() => {
        useAuthStore.setState({
          activeAccount: {
            id: accountId,
            accountType: 'PERSONAL',
            organizationId: null,
            roleId: null,
          },
        });
      });
    }

    function lastCall() {
      const calls = mockedUseDocuments.mock.calls;
      return calls[calls.length - 1][0];
    }

    function stored(accountId: string) {
      return window.localStorage.getItem(`documents-view:${accountId}`);
    }

    beforeEach(() => {
      window.localStorage.clear();
      activate('acc-1');
    });

    afterEach(() => {
      useAuthStore.setState({ activeAccount: null });
    });

    it('sin vista en la URL ni guardada, muestra "Todos"', async () => {
      renderWithProviders(<DocumentsView />);

      await waitFor(() => expect(lastCall().enabled).toBe(true));
      expect(lastCall().filters.view).toBe(DocumentView.All);
      expect(screen.getByRole('tab', { name: 'Todos' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    /** No se consulta "Todos" de paso antes de aplicar la pestaña recordada. */
    it('no consulta hasta saber qué pestaña recordar', async () => {
      window.localStorage.setItem(
        'documents-view:acc-1',
        '{"filter":"completed"}',
      );
      renderWithProviders(<DocumentsView />);

      await waitFor(() => expect(lastCall().enabled).toBe(true));
      const enabledCalls = mockedUseDocuments.mock.calls.filter(
        ([params]) => params.enabled,
      );
      expect(
        enabledCalls.every(([params]) => params.filters.view === DocumentView.Completed),
      ).toBe(true);
    });

    it('conserva la pestaña al salir de Documentos y regresar', async () => {
      const user = userEvent.setup();
      const { unmount } = renderWithProviders(<DocumentsView />);
      await waitFor(() => expect(lastCall().enabled).toBe(true));

      await user.click(screen.getByRole('tab', { name: 'Completados' }));
      await waitFor(() =>
        expect(stored('acc-1')).toBe('{"filter":"completed"}'),
      );

      unmount();
      renderWithProviders(<DocumentsView />);

      await waitFor(() =>
        expect(screen.getByRole('tab', { name: 'Completados' })).toHaveAttribute(
          'aria-selected',
          'true',
        ),
      );
      expect(lastCall().filters.view).toBe(DocumentView.Completed);
    });

    /** Sólo la pestaña: ni la búsqueda ni los filtros del panel viajan a `localStorage`. */
    it('no guarda la búsqueda ni los filtros', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      await waitFor(() => expect(lastCall().enabled).toBe(true));

      await user.type(
        screen.getByRole('searchbox', { name: /buscar por documento/i }),
        'contrato',
      );
      await user.click(screen.getByRole('tab', { name: 'En proceso' }));
      await waitFor(() => expect(lastCall().filters.search).toBe('contrato'));

      // Regresión: la búsqueda se aplica tras una pausa y antes lo hacía sobre los filtros de
      // cuando se tecleó, devolviendo la pestaña a "Todos".
      expect(lastCall().filters.view).toBe(DocumentView.Pending);
      expect(stored('acc-1')).toBe('{"filter":"pending"}');
    });

    it('al cambiar de cuenta muestra la vista de esa cuenta, o "Todos" si no tiene', async () => {
      window.localStorage.setItem(
        'documents-view:acc-2',
        '{"filter":"requires_my_signature"}',
      );
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      await waitFor(() => expect(lastCall().enabled).toBe(true));
      await user.click(screen.getByRole('tab', { name: 'Completados' }));

      activate('acc-2');
      await waitFor(() =>
        expect(lastCall().filters.view).toBe(DocumentView.RequiresMySignature),
      );
      expect(stored('acc-1')).toBe('{"filter":"completed"}');

      activate('acc-3');
      await waitFor(() => expect(lastCall().filters.view).toBe(DocumentView.All));

      activate('acc-1');
      await waitFor(() =>
        expect(lastCall().filters.view).toBe(DocumentView.Completed),
      );
      expect(stored('acc-2')).toBe('{"filter":"requires_my_signature"}');
    });

    it('una vista válida en la URL tiene prioridad y se guarda para la cuenta', async () => {
      window.localStorage.setItem(
        'documents-view:acc-1',
        '{"filter":"pending"}',
      );
      searchParams.set('view', DocumentView.Completed);

      renderWithProviders(<DocumentsView />);

      await waitFor(() => expect(lastCall().enabled).toBe(true));
      expect(lastCall().filters.view).toBe(DocumentView.Completed);
      await waitFor(() =>
        expect(stored('acc-1')).toBe('{"filter":"completed"}'),
      );
    });

    it('una vista inválida en la URL se ignora y manda la guardada', async () => {
      window.localStorage.setItem(
        'documents-view:acc-1',
        '{"filter":"pending"}',
      );
      searchParams.set('view', 'inventada');

      renderWithProviders(<DocumentsView />);

      await waitFor(() => expect(lastCall().filters.view).toBe(DocumentView.Pending));
    });

    it('al cambiar de vista vuelve a la primera página', async () => {
      mockedUseDocuments.mockReturnValue({
        data: {
          items: [],
          pagination: { page: 1, limit: 25, total: 60, totalPages: 3 },
        },
        isPending: false,
        isError: false,
        isSuccess: true,
        isPlaceholderData: false,
      });
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      await waitFor(() => expect(lastCall().enabled).toBe(true));
      await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
      expect(lastCall().page).toBe(2);

      await user.click(screen.getByRole('tab', { name: 'Completados' }));

      await waitFor(() =>
        expect(lastCall()).toMatchObject({
          page: 1,
          filters: expect.objectContaining({ view: DocumentView.Completed }),
        }),
      );
    });
  });

  describe('pestañas', () => {
    it('ofrece Todos, Por atender, En proceso y Completados', () => {
      renderWithProviders(<DocumentsView />);

      const tablist = screen.getByRole('tablist', {
        name: 'Vistas de documentos',
      });
      expect(
        within(tablist)
          .getAllByRole('tab')
          .map((tab) => tab.textContent),
      ).toEqual(['Todos', 'Por atender', 'En proceso', 'Completados']);
      within(tablist)
        .getAllByRole('tab')
        .forEach((tab) =>
          expect(tab).toHaveAttribute('aria-controls', 'documents-table'),
        );
    });

    it.each([
      ['Por atender', DocumentView.RequiresMySignature],
      ['En proceso', DocumentView.Pending],
      ['Completados', DocumentView.Completed],
    ])('"%s" consulta view=%s', async (name, view) => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      await user.click(screen.getByRole('tab', { name }));

      await waitFor(() => expect(lastFilters().view).toBe(view));
      expect(screen.getByRole('tab', { name })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('conserva la búsqueda y los filtros al cambiar de pestaña', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      await user.type(
        screen.getByRole('searchbox', { name: /buscar por documento/i }),
        'contrato',
      );
      await waitFor(() => expect(lastFilters().search).toBe('contrato'));
      await user.click(screen.getByRole('button', { name: /^filtros$/i }));
      const panel = await screen.findByRole('dialog');
      await user.click(within(panel).getByRole('checkbox', { name: 'Solo creados por mí' }));
      await user.keyboard('{Escape}');

      await user.click(screen.getByRole('tab', { name: 'En proceso' }));

      await waitFor(() =>
        expect(lastFilters()).toMatchObject({
          view: DocumentView.Pending,
          search: 'contrato',
          createdByMe: true,
        }),
      );
      const calls = mockedUseDocuments.mock.calls;
      expect(calls[calls.length - 1][0].page).toBe(1);
    });

    it('se recorren con las flechas y se activan con Enter', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      screen.getByRole('tab', { name: 'Todos' }).focus();
      await user.keyboard('{ArrowRight}');
      expect(
        screen.getByRole('tab', { name: 'Por atender' }),
      ).toHaveFocus();
      await user.keyboard('{Enter}');

      await waitFor(() =>
        expect(lastFilters().view).toBe(DocumentView.RequiresMySignature),
      );
    });

    /** "Limpiar filtros" no saca de la pestaña: no es un filtro del panel. */
    it('limpiar filtros conserva la pestaña', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      await user.click(screen.getByRole('tab', { name: 'Completados' }));
      await user.click(screen.getByRole('button', { name: /filtros/i }));
      const panel = await screen.findByRole('dialog');
      within(panel).getByRole('combobox', { name: 'Estado del documento' }).focus();
      await user.keyboard('{Enter}');
      await user.click(await screen.findByRole('option', { name: 'Rechazado' }));
      await user.keyboard('{Escape}');
      await user.click(within(panel).getByRole('button', { name: 'Limpiar' }));

      await waitFor(() => expect(lastFilters().statuses).toEqual([]));
      expect(lastFilters().view).toBe(DocumentView.Completed);
      await user.click(within(panel).getByRole('button', { name: 'Ver' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('muestra "Creados por mí" apagado al abrir el panel y deja encenderlo y apagarlo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);

    await user.click(screen.getByRole('button', { name: /filtros/i }));
    const panel = await screen.findByRole('dialog');

    expect(within(panel).getByRole('combobox', { name: 'Estado del documento' }))
      .toHaveTextContent('Todos los estados');

    const createdByMe = within(panel).getByRole('checkbox', {
      name: 'Solo creados por mí',
    });
    expect(createdByMe).not.toBeChecked();
    expect(
      within(panel).queryByRole('button', { name: 'Todos' }),
    ).not.toBeInTheDocument();

    await user.click(createdByMe);
    await waitFor(() => expect(lastFilters().createdByMe).toBe(true));

    await user.click(createdByMe);
    await waitFor(() => expect(lastFilters().createdByMe).toBe(false));
  });

  it('acumula varios estados a la vez', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);

    await user.click(screen.getByRole('button', { name: /filtros/i }));
    const panel = await screen.findByRole('dialog');
    within(panel).getByRole('combobox', { name: 'Estado del documento' }).focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('option', { name: 'Pendiente de firma' }));
    await user.click(screen.getByRole('option', { name: 'Rechazado' }));

    await waitFor(() =>
      expect(lastFilters().statuses).toEqual([
        DocumentStatus.PendingSignature,
        DocumentStatus.Rejected,
      ]),
    );
  });

  it.each([
    ['Últimos 7 días', 6],
    ['Últimos 30 días', 29],
    ['Este mes', null],
  ])('filtra la fecha de creación por %s', async (label, daysBack) => {
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);
    await user.click(screen.getByRole('button', { name: /^filtros$/i }));
    const panel = await screen.findByRole('dialog');
    within(panel).getByRole('combobox', { name: 'Período de creación' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('option', { name: 'Personalizado' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: label }));

    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (daysBack === null) start.setDate(1);
    else start.setDate(start.getDate() - daysBack);
    const format = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    await waitFor(() => expect(lastFilters()).toMatchObject({ createdFrom: format(start), createdTo: format(today) }));
    expect(within(panel).getByRole('combobox', { name: 'Período de creación' })).toHaveTextContent(label);
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: `Quitar filtro: Creación: ${label}` })).toBeInTheDocument();
  });

  /**
   * Sin secciones, un resultado vacío no distingue "no hay documentos" de "quedó un filtro
   * puesto": los chips son lo que hace visible la diferencia, y quitarlos no obliga a reabrir el
   * panel.
   */
  it('muestra cada filtro aplicado como chip removible', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);

    await user.click(screen.getByRole('button', { name: /filtros/i }));
    const panel = await screen.findByRole('dialog');
    within(panel).getByRole('combobox', { name: 'Estado del documento' }).focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('option', { name: 'Pendiente de firma' }));
    await user.keyboard('{Escape}');
    await user.keyboard('{Escape}');

    const chip = await screen.findByRole('button', {
      name: /quitar filtro: pendiente de firma/i,
    });
    expect(screen.getByText('Filtros activos:')).toBeInTheDocument();
    await user.click(chip);

    await waitFor(() => expect(lastFilters().statuses).toEqual([]));
  });

  it('limpia todos los filtros activos sin cambiar la pestaña', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);
    await user.click(screen.getByRole('tab', { name: 'Completados' }));
    await user.click(screen.getByRole('button', { name: /^filtros$/i }));
    const panel = await screen.findByRole('dialog');
    await user.click(within(panel).getByRole('checkbox', { name: 'Solo creados por mí' }));
    await user.click(within(panel).getByRole('checkbox', { name: 'Solo archivados' }));
    await user.click(within(panel).getByRole('button', { name: 'Ver' }));
    await user.click(screen.getByRole('button', { name: 'Limpiar todo' }));
    await waitFor(() => expect(lastFilters()).toMatchObject({ createdByMe: false, archived: false, view: DocumentView.Completed }));
    expect(screen.queryByRole('button', { name: 'Limpiar todo' })).not.toBeInTheDocument();
  });

  /** Historia "Agregar filtro de documentos archivados". */
  describe('filtro "Archivados"', () => {
    async function openPanel(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole('button', { name: /filtros/i }));
      return screen.findByRole('dialog');
    }

    /** Una respuesta ya resuelta, que es cuando tiene sentido hablar de "vacío". */
    function respondWith(items: unknown[]) {
      mockedUseDocuments.mockReturnValue({
        data: {
          items,
          pagination: {
            page: 1,
            limit: 25,
            total: items.length,
            totalPages: items.length ? 1 : 0,
          },
        },
        isLoading: false,
        isError: false,
        isSuccess: true,
      });
    }

    it('se ofrece en el panel y se combina con el recorte elegido', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      const panel = await openPanel(user);
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo creados por mí' }),
      );
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
      );

      await waitFor(() => expect(lastFilters().archived).toBe(true));
      expect(lastFilters().createdByMe).toBe(true);
      expect(
        within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
      ).toBeChecked();
    });

    /** Elegir un filtro vuelve a la primera página, también éste. */
    it('al aplicarlo vuelve a la primera página', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      const panel = await openPanel(user);
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
      );

      await waitFor(() => expect(lastFilters().archived).toBe(true));
      const calls = mockedUseDocuments.mock.calls;
      expect(calls[calls.length - 1][0].page).toBe(1);
    });

    it('se quita desde su chip para volver a los documentos activos', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      const panel = await openPanel(user);
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
      );
      await user.keyboard('{Escape}');

      await user.click(
        await screen.findByRole('button', {
          name: /quitar filtro: archivados/i,
        }),
      );

      await waitFor(() => expect(lastFilters().archived).toBe(false));
    });

    it('sin archivados muestra un estado vacío claro y la salida a los activos', async () => {
      respondWith([]);
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      const panel = await openPanel(user);
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
      );
      await user.keyboard('{Escape}');

      expect(
        await screen.findByText('No tienes documentos archivados'),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', { name: /ver documentos activos/i }),
      );

      await waitFor(() => expect(lastFilters().archived).toBe(false));
      expect(
        screen.queryByText('No tienes documentos archivados'),
      ).not.toBeInTheDocument();
    });

    /** Con otros criterios, "no tienes archivados" podría ser falso: se dice otra cosa. */
    it('con búsqueda u otros filtros, el vacío no afirma que no haya archivados', async () => {
      respondWith([]);
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      const panel = await openPanel(user);
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
      );
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo creados por mí' }),
      );
      await user.keyboard('{Escape}');

      expect(
        await screen.findByText(
          'Ningún documento archivado coincide con la búsqueda o los filtros',
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('No tienes documentos archivados'),
      ).not.toBeInTheDocument();
    });

    it('fuera del filtro no muestra el estado vacío de archivados', () => {
      respondWith([]);
      renderWithProviders(<DocumentsView />);

      expect(
        screen.queryByText(/documentos archivados/i),
      ).not.toBeInTheDocument();
    });

    /** Lo que se lista ahí ya está archivado: ofrecer "Archivar" otra vez no tiene sentido. */
    it('en la vista de archivados no ofrece "Archivar"', async () => {
      respondWith([
        {
          id: 'doc-archivado',
          fileName: 'contrato.pdf',
          creator: 'Ana López',
          totalPages: 1,
          status: DocumentStatus.Completed,
          createdAt: '2026-03-15T12:00:00.000Z',
          signedAt: '2026-05-10T12:00:00.000Z',
        },
      ]);
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      const panel = await openPanel(user);
      await user.click(
        within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
      );
      await user.keyboard('{Escape}');

      await user.click(
        screen.getByRole('button', { name: /^acciones de /i }),
      );
      const menu = await screen.findByRole('menu');

      expect(
        within(menu).getByRole('menuitem', { name: 'Descargar' }),
      ).toBeInTheDocument();
      expect(
        within(menu).queryByRole('menuitem', { name: /archivar/i }),
      ).not.toBeInTheDocument();
    });

    /**
     * Recuperar es el camino de vuelta de "Archivar": vive en la vista de archivados y pide el mismo
     * permiso de lectura que archivar.
     */
    describe('recuperar un documento archivado', () => {
      const ARCHIVED_DOCUMENT = {
        id: 'doc-archivado',
        fileName: 'contrato.pdf',
        creator: 'Ana López',
        totalPages: 1,
        status: DocumentStatus.Completed,
        createdAt: '2026-03-15T12:00:00.000Z',
        signedAt: '2026-05-10T12:00:00.000Z',
      };

      beforeEach(() => restoreMutate.mockReset());

      async function openRowMenu(
        user: ReturnType<typeof userEvent.setup>,
        { archived }: { archived: boolean },
      ) {
        if (archived) {
          const panel = await openPanel(user);
          await user.click(
            within(panel).getByRole('checkbox', { name: 'Solo archivados' }),
          );
          await user.keyboard('{Escape}');
        }
        await user.click(
          screen.getByRole('button', { name: /^acciones de /i }),
        );
        return screen.findByRole('menu');
      }

      it('en la vista de archivados ofrece "Recuperar" y lo ejecuta sobre esa fila', async () => {
        respondWith([ARCHIVED_DOCUMENT]);
        const user = userEvent.setup();
        renderWithProviders(<DocumentsView />, {
          permissions: ['DOCUMENT.READ_OWN'],
        });

        const menu = await openRowMenu(user, { archived: true });
        await user.click(
          within(menu).getByRole('menuitem', { name: 'Recuperar' }),
        );

        expect(restoreMutate).toHaveBeenCalledWith('doc-archivado');
        expect(
          screen.queryByRole('menuitem', { name: 'Archivar' }),
        ).not.toBeInTheDocument();
      });

      it('fuera de la vista de archivados no ofrece "Recuperar"', async () => {
        respondWith([ARCHIVED_DOCUMENT]);
        const user = userEvent.setup();
        renderWithProviders(<DocumentsView />, {
          permissions: ['DOCUMENT.READ_OWN'],
        });

        const menu = await openRowMenu(user, { archived: false });

        expect(
          within(menu).getByRole('menuitem', { name: 'Archivar' }),
        ).toBeInTheDocument();
        expect(
          within(menu).queryByRole('menuitem', { name: 'Recuperar' }),
        ).not.toBeInTheDocument();
      });

      it('sin permiso de lectura de documentos no ofrece "Recuperar"', async () => {
        respondWith([ARCHIVED_DOCUMENT]);
        const user = userEvent.setup();
        renderWithProviders(<DocumentsView />);

        const menu = await openRowMenu(user, { archived: true });

        expect(
          within(menu).queryByRole('menuitem', { name: 'Recuperar' }),
        ).not.toBeInTheDocument();
      });
    });
  });

  it('lleva al detalle desde el enlace del nombre, no desde la fila', async () => {
    mockedUseDocuments.mockReturnValue({
      data: {
        items: [
          {
            id: 'doc-9',
            fileName: 'contrato.pdf',
            fileType: 'application/pdf',
            signers: [],
            witnesses: [],
            creator: 'Sara Ramírez',
            totalPages: 1,
            status: DocumentStatus.PendingSignature,
            createdAt: new Date(2026, 2, 15).toISOString(),
            signedAt: null,
          },
        ],
        pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
      },
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);

    expect(screen.getByRole('link', { name: 'contrato.pdf' })).toHaveAttribute(
      'href',
      '/dashboard/documents/doc-9',
    );

    // Clicar en otra celda de la fila no navega.
    await user.click(screen.getByText('Sara Ramírez'));
    expect(push).not.toHaveBeenCalled();
  });

  /**
   * El alta salió del sidebar: este botón es el único acceso a la creación desde la navegación,
   * así que si desaparece la pantalla queda sin manera de llegar al alta salvo tecleando la
   * URL a mano.
   */
  it('ofrece "Solicitar firma" desde la misma pantalla', () => {
    renderWithProviders(<DocumentsView />);

    expect(document.querySelector('[data-documents-view]')).toBeInTheDocument();

    const request = screen.getByRole('button', { name: 'Solicitar firma' });
    expect(request).toHaveAttribute('href', '/dashboard/documents/create');
    for (const action of [
      request,
      screen.getByRole('button', { name: 'Filtros' }),
      screen.getByRole('button', { name: 'Personalizar columnas' }),
    ]) {
      expect(action).toHaveClass('h-10', 'text-[13.5px]', 'font-semibold', 'rounded-md', '[&>svg]:size-4');
      expect(action.querySelector('svg')).toBeInTheDocument();
    }
    expect(
      screen.queryByRole('button', { name: /crear documento/i }),
    ).not.toBeInTheDocument();
  });

  it('encabeza con el título, la descripción y la cuenta en la que se mira', () => {
    useAuthStore.setState({
      activeAccount: {
        id: 'account-personal',
        accountType: 'PERSONAL',
        organizationId: null,
        roleId: null,
      },
    });
    renderWithProviders(<DocumentsView />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Documentos' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(translate(DASHBOARD_PAGES.documents.description)),
    ).toBeInTheDocument();
    expect(screen.getByText('Mi espacio')).toBeInTheDocument();
    useAuthStore.setState({ activeAccount: null });
  });

  /** Ordenar por "Última actividad" viaja a la consulta: el servidor ordena el conjunto completo. */
  it('ordena por Última actividad en la consulta y vuelve a la primera página', async () => {
    mockedUseDocuments.mockReturnValue({
      data: {
        items: [
          {
            id: 'doc-1',
            fileName: 'contrato.pdf',
            creator: 'Ana López',
            totalPages: 1,
            status: DocumentStatus.Completed,
            createdAt: '2026-03-15T12:00:00.000Z',
            lastActivityAt: '2026-05-10T12:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 25, total: 60, totalPages: 3 },
      },
      isPending: false,
      isError: false,
      isSuccess: true,
      isPlaceholderData: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentsView />);
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));

    await user.click(screen.getByRole('button', { name: 'Última actividad' }));

    await waitFor(() => {
      const calls = mockedUseDocuments.mock.calls;
      expect(calls[calls.length - 1][0]).toMatchObject({
        sort: { field: 'lastActivityAt', direction: 'desc' },
        page: 1,
      });
    });
  });
  /** Historia "Actualizar tabla de documentos a fondo blanco": los estados de la consulta. */
  describe('estados de la consulta', () => {
    it('mientras la consulta no tiene datos, la tabla muestra la carga', () => {
      mockedUseDocuments.mockReturnValue({
        data: undefined,
        isPending: true,
        isError: false,
      });

      renderWithProviders(<DocumentsView />);

      expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByRole('status')).toHaveTextContent(
        'Cargando documentos',
      );
    });

    it('si la consulta falla, la tabla muestra el error', () => {
      mockedUseDocuments.mockReturnValue({
        data: undefined,
        isPending: false,
        isError: true,
      });

      renderWithProviders(<DocumentsView />);

      expect(screen.getByRole('alert')).toHaveTextContent(
        DOCUMENTS_LOAD_ERROR_MESSAGE,
      );
    });

    it('sin documentos, la tabla muestra el estado vacío', () => {
      renderWithProviders(<DocumentsView />);

      expect(
        screen.getByText('No hay documentos para mostrar.'),
      ).toBeInTheDocument();
    });
  });

  /**
   * La paginación contra un listado simulado que responde como el backend: páginas desde 1,
   * `totalPages = ceil(total / limit)` (0 sin documentos) y la página pedida aunque ya no exista.
   */
  describe('paginación', () => {
    let totalDocuments = 60;

    function buildItems(page: number, limit: number) {
      const first = (page - 1) * limit;
      const count = Math.max(0, Math.min(limit, totalDocuments - first));
      return Array.from({ length: count }, (_, index) => ({
        id: `doc-${first + index + 1}`,
        fileName: `documento-${first + index + 1}.pdf`,
        creator: 'Ana López',
        totalPages: 1,
        status: DocumentStatus.PendingSignature,
        createdAt: '2026-03-15T12:00:00.000Z',
      }));
    }

    function lastQuery() {
      const calls = mockedUseDocuments.mock.calls;
      return calls[calls.length - 1][0];
    }

    function control(name: string) {
      return screen.getByRole('button', { name });
    }

    function indicator() {
      return document.querySelector(
        '[data-slot="documents-table-page-indicator"]',
      );
    }

    /**
     * Vuelve a renderizar la vista dentro de los mismos providers, como cuando una mutación
     * invalida `['documents']` y llega la respuesta nueva.
     */
    let simulateRefetch: () => void = () => {};
    function RefetchHarness() {
      const [, setTick] = useState(0);
      simulateRefetch = () => setTick((tick) => tick + 1);
      return <DocumentsView />;
    }

    beforeEach(() => {
      totalDocuments = 60;
      useAuthStore.setState({
        activeAccount: {
          id: 'account-1',
          accountType: 'PERSONAL',
          organizationId: null,
          roleId: null,
        },
      });
      mockedUseDocuments.mockImplementation(
        ({ page, limit }: { page: number; limit: number }) => ({
          data: {
            items: buildItems(page, limit),
            pagination: {
              page,
              limit,
              total: totalDocuments,
              totalPages: Math.ceil(totalDocuments / limit),
            },
          },
          isPending: false,
          isLoading: false,
          isError: false,
          isSuccess: true,
          isPlaceholderData: false,
        }),
      );
    });

    it('abre en la página 1 con 25 por página y carga la primera página', () => {
      renderWithProviders(<DocumentsView />);

      expect(lastQuery()).toMatchObject({ page: 1, limit: 25 });
      expect(screen.getByText('documento-1.pdf')).toBeInTheDocument();
      expect(indicator()).toHaveTextContent('1 de 3');
      expect(control('Página anterior')).toBeDisabled();
    });

    it('carga la página intermedia y la última con sus documentos', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      await user.click(control('Página siguiente'));

      expect(lastQuery()).toMatchObject({ page: 2, limit: 25 });
      expect(screen.getByText('documento-26.pdf')).toBeInTheDocument();
      expect(screen.queryByText('documento-1.pdf')).not.toBeInTheDocument();

      await user.click(control('Última página'));

      expect(lastQuery()).toMatchObject({ page: 3, limit: 25 });
      expect(screen.getByText('documento-60.pdf')).toBeInTheDocument();
      expect(indicator()).toHaveTextContent('3 de 3');
      expect(control('Página siguiente')).toBeDisabled();
      expect(control('Última página')).toBeDisabled();
    });

    /**
     * Mientras llega la página pedida, la consulta trae como placeholder la anterior. Sus filas no
     * se pintan como si fueran de la página nueva: se ve la carga, y el indicador ya dice a dónde
     * se va.
     */
    it('mientras cambia de página muestra la carga y no las filas anteriores', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      mockedUseDocuments.mockImplementation(({ limit }: { limit: number }) => ({
        data: {
          items: buildItems(1, limit),
          pagination: { page: 1, limit, total: 60, totalPages: 3 },
        },
        isPending: false,
        isLoading: false,
        isError: false,
        isSuccess: true,
        isPlaceholderData: true,
      }));
      await user.click(control('Página siguiente'));

      expect(screen.getByRole('status')).toHaveTextContent(
        'Cargando documentos',
      );
      expect(screen.queryByText('documento-1.pdf')).not.toBeInTheDocument();
      expect(indicator()).toHaveTextContent('2 de 3');
    });

    it('vuelve a la primera página al buscar', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      await user.click(control('Página siguiente'));
      expect(lastQuery().page).toBe(2);

      await user.type(
        screen.getByRole('searchbox', {
          name: /buscar por documento o participante/i,
        }),
        'contrato',
      );

      await waitFor(() => expect(lastQuery().filters.search).toBe('contrato'));
      expect(lastQuery().page).toBe(1);
    });

    it('vuelve a la primera página al cambiar de cuenta activa', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      await user.click(control('Última página'));
      expect(lastQuery().page).toBe(3);

      act(() => {
        useAuthStore.setState({
          activeAccount: {
            id: 'account-2',
            accountType: 'ORGANIZATION',
            organizationId: 'org-1',
            roleId: null,
          },
        });
      });

      expect(lastQuery().page).toBe(1);
      expect(indicator()).toHaveTextContent('1 de 3');
    });

    it('vuelve a la primera página y pide otro límite al cambiar el tamaño', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      await user.click(control('Página siguiente'));

      screen
        .getByRole('combobox', { name: 'Documentos por página' })
        .focus();
      await user.keyboard('{Enter}');
      await user.click(await screen.findByRole('option', { name: '10' }));

      expect(lastQuery()).toMatchObject({ page: 1, limit: 10 });
      expect(indicator()).toHaveTextContent('1 de 6');
    });

    /**
     * Archivar o cancelar el último documento de la última página invalida la lista, y el
     * refetch trae una página menos: la tabla no debe quedarse en una página que ya no existe
     * diciendo "no hay documentos".
     */
    it('si la página actual deja de existir, pasa a la última válida', async () => {
      const user = userEvent.setup();
      totalDocuments = 51;
      renderWithProviders(<RefetchHarness />);
      await user.click(control('Última página'));
      expect(lastQuery().page).toBe(3);
      expect(screen.getByText('documento-51.pdf')).toBeInTheDocument();

      totalDocuments = 50;
      act(() => simulateRefetch());

      await waitFor(() => expect(lastQuery().page).toBe(2));
      expect(screen.getByText('documento-50.pdf')).toBeInTheDocument();
      expect(
        screen.queryByText('No hay documentos para mostrar.'),
      ).not.toBeInTheDocument();
      expect(indicator()).toHaveTextContent('2 de 2');
    });

    it('si se va el último documento de todos, vuelve a la página 1 vacía', async () => {
      const user = userEvent.setup();
      totalDocuments = 26;
      renderWithProviders(<RefetchHarness />);
      await user.click(control('Página siguiente'));
      expect(lastQuery().page).toBe(2);

      totalDocuments = 0;
      act(() => simulateRefetch());

      await waitFor(() => expect(lastQuery().page).toBe(1));
      expect(
        screen.getByText('No hay documentos para mostrar.'),
      ).toBeInTheDocument();
      expect(indicator()).toHaveTextContent('1 de 1');
    });

    it('con una sola página no ofrece navegación', () => {
      totalDocuments = 3;
      renderWithProviders(<DocumentsView />);

      expect(indicator()).toHaveTextContent('1 de 1');
      expect(control('Página siguiente')).toBeDisabled();
      expect(control('Última página')).toBeDisabled();
    });
  });

  /**
   * Historia "Personalizador de columnas en la tabla de Documentos": cada usuario elige qué
   * columnas ver, la elección sobrevive a la recarga y la columna de acciones no se puede ocultar.
   */
  describe('personalizar columnas', () => {
    const storageKey = 'documents-table-columns:user-1';

    function headers() {
      return screen
        .getAllByRole('columnheader')
        .map((header) => header.textContent ?? '');
    }

    async function openMenu(user: ReturnType<typeof userEvent.setup>) {
      await user.click(
        screen.getByRole('button', { name: /personalizar columnas/i }),
      );
      return screen.findByRole('menu');
    }

    beforeEach(() => {
      window.localStorage.clear();
      useAuthStore.setState({
        user: {
          id: 'user-1',
          email: 'ana@example.com',
          identificationNumber: 'LOPA800101',
          name: 'Ana',
          lastName: 'López',
          signingCredentialStatus: SigningCredentialStatus.Configured,
          personalConfigured: true,
        },
      });
      mockedUseDocuments.mockReturnValue({
        data: {
          items: [
            {
              id: 'doc-1',
              fileName: 'contrato.pdf',
              creator: 'Ana López',
              totalPages: 1,
              status: DocumentStatus.PendingSignature,
              createdAt: '2026-03-15T12:00:00.000Z',
            },
          ],
          pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
        },
        isPending: false,
        isLoading: false,
        isError: false,
        isSuccess: true,
        isPlaceholderData: false,
      });
    });

    afterEach(() => {
      useAuthStore.setState({ user: null });
    });

    it('muestra las columnas configurables sin documento ni índice', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      const menu = await openMenu(user);
      const options = within(menu).getAllByRole('menuitemcheckbox');

      expect(options.map((option) => option.textContent)).toEqual([
        'Participación',
        'Estado',
        'Última actividad',
        'Fecha de creación',
        'Fecha de firma',
      ]);
      expect(
        options
          .filter((option) => option.getAttribute('aria-checked') === 'true')
          .map((option) => option.textContent),
      ).toEqual([
        'Estado',
        'Última actividad',
      ]);
      expect(headers()).toEqual([
        'Documento',
        'Estado',
        'Última actividad',
        'Acciones',
      ]);
      expect(
        within(menu).queryByRole('menuitemcheckbox', { name: /documento|índice/i }),
      ).not.toBeInTheDocument();
      expect(
        within(menu).queryByRole('menuitemcheckbox', { name: /acciones/i }),
      ).not.toBeInTheDocument();
    });

    it('muestra y vuelve a ocultar una columna en su posición, sin cerrar el menú', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      const menu = await openMenu(user);
      const participation = within(menu).getByRole('menuitemcheckbox', {
        name: 'Participación',
      });

      await user.click(participation);

      expect(headers().slice(0, 2)).toEqual(['Documento', 'Participación']);
      expect(participation).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByRole('menu')).toBeInTheDocument();
      // La fila sigue pintando una celda por encabezado.
      const row = screen.getByText('contrato.pdf').closest('tr')!;
      expect(within(row).getAllByRole('cell')).toHaveLength(headers().length);

      await user.click(participation);

      expect(headers()).not.toContain('Participación');
      expect(participation).toHaveAttribute('aria-checked', 'false');
    });

    it('la columna de acciones sigue aunque se oculten todas las demás', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      const menu = await openMenu(user);

      for (const option of within(menu).getAllByRole('menuitemcheckbox')) {
        if (
          option.getAttribute('aria-disabled') !== 'true' &&
          option.getAttribute('aria-checked') === 'true'
        ) {
          await user.click(option);
        }
      }

      expect(headers()).toEqual(['Documento', 'Acciones']);
      expect(
        screen.getByRole('columnheader', { name: 'Acciones' }),
      ).toBeInTheDocument();
    });

    it('guarda la preferencia por usuario y la restaura al recargar', async () => {
      const user = userEvent.setup();
      const { unmount } = renderWithProviders(<DocumentsView />);
      const menu = await openMenu(user);
      await user.click(
        within(menu).getByRole('menuitemcheckbox', { name: 'Fecha de creación' }),
      );

      expect(JSON.parse(window.localStorage.getItem(storageKey)!)).toEqual({
        version: 2,
        visible: ['document', 'status', 'lastActivityAt', 'createdAt'],
      });

      unmount();
      renderWithProviders(<DocumentsView />);

      expect(headers()).not.toContain('Fecha de firma');
      expect(headers()).toContain('Fecha de creación');
    });

    /**
     * Una preferencia guardada antes de "Última actividad" (arreglo suelto) conserva lo elegido
     * —incluidas las fechas— y suma la columna nueva.
     */
    it('migra una preferencia guardada con el formato anterior', () => {
      window.localStorage.setItem(
        storageKey,
        '["index","document","status","createdAt","signedAt"]',
      );
      renderWithProviders(<DocumentsView />);

      expect(headers()).toEqual([
        '#Índice',
        'Documento',
        'Estado',
        'Última actividad',
        'Fecha de creación',
        'Fecha de firma',
        'Acciones',
      ]);
    });

    it('con una preferencia ilegible abre con la configuración predeterminada', () => {
      window.localStorage.setItem(storageKey, '{roto');
      renderWithProviders(<DocumentsView />);

      expect(headers()).toContain('Última actividad');
      expect(headers()).toHaveLength(4);
    });

    it('al restablecer una preferencia con fecha de creación oculta las dos fechas opcionales', async () => {
      window.localStorage.setItem(storageKey, '{"version":2,"visible":["document","creator","status","lastActivityAt","createdAt"]}');
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);

      expect(headers()).not.toContain('Creado por');
      expect(headers()).toContain('Fecha de creación');
      expect(headers()).not.toContain('Fecha de firma');
      const menu = await openMenu(user);
      await user.click(within(menu).getByRole('menuitem', { name: /restablecer columnas/i }));

      expect(headers()).not.toContain('Fecha de firma');
      expect(headers()).not.toContain('Fecha de creación');
    });

    it('"Restablecer columnas" vuelve a la configuración predeterminada', async () => {
      window.localStorage.setItem(
        storageKey,
        '{"version":2,"visible":["document"]}',
      );
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      expect(headers()).toEqual(['Documento', 'Acciones']);

      const menu = await openMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: /restablecer columnas/i }),
      );

      expect(headers()).toHaveLength(4);
      expect(window.localStorage.getItem(storageKey)).toBeNull();
    });

    it('se maneja con teclado', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsView />);
      screen.getByRole('button', { name: /personalizar columnas/i }).focus();

      await user.keyboard('{Enter}');
      const menu = await screen.findByRole('menu');
      const participation = within(menu).getByRole('menuitemcheckbox', {
        name: 'Participación',
      });
      await waitFor(() => expect(participation).toHaveFocus());
      await user.keyboard(' ');

      expect(participation).toHaveAttribute('aria-checked', 'true');
      expect(headers()).toContain('Participación');
    });

    it('mantiene los estados de carga y vacío ocupando todo el ancho', () => {
      window.localStorage.setItem(
        storageKey,
        '{"version":2,"visible":["document","status"]}',
      );
      mockedUseDocuments.mockReturnValue({
        data: {
          items: [],
          pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
        },
        isPending: false,
        isLoading: false,
        isError: false,
        isSuccess: true,
        isPlaceholderData: false,
      });
      renderWithProviders(<DocumentsView />);

      const emptyCell = screen
        .getByText('No hay documentos para mostrar.')
        .closest('td')!;
      expect(emptyCell).toHaveAttribute('colspan', '3');
    });
  });
});
