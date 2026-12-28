import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '@/test-utils';
import DirectoryContactsDialog from './DirectoryContactsDialog';
import {
  searchDirectoryContactsRequest,
  type DirectoryContact,
} from '../_requests';

jest.mock('../_requests', () => ({
  ...jest.requireActual('../_requests'),
  searchDirectoryContactsRequest: jest.fn(),
}));

const mockedSearch = searchDirectoryContactsRequest as jest.Mock;

const ANA: DirectoryContact = {
  id: 'contact-1',
  firstName: 'Ana',
  lastName: 'García López',
  email: 'ana.garcia@example.com',
  linkedUserId: 'user-ana',
};
const EXTERNAL: DirectoryContact = {
  id: 'contact-2',
  firstName: 'Carlos',
  lastName: 'Hernández',
  email: 'carlos@externo.mx',
  linkedUserId: null,
};
const RECENT: DirectoryContact = {
  id: 'contact-3',
  firstName: 'Lucía',
  lastName: 'Reciente',
  email: 'lucia@example.com',
  linkedUserId: 'user-lucia',
};

function renderDialog(open = true) {
  const props = {
    onOpenChange: jest.fn(),
    onSelectSigner: jest.fn(),
    onSelectWitness: jest.fn(),
  };
  renderWithProviders(<DirectoryContactsDialog open={open} {...props} />);
  return props;
}

/** Responde los recientes sin texto y `matches` con texto, como el backend. */
function mockDirectory(matches: DirectoryContact[] | Error) {
  mockedSearch.mockImplementation(async (search: string) => {
    if (search === '') return [RECENT];
    if (matches instanceof Error) throw matches;
    return matches;
  });
}

const searchbox = () =>
  screen.getByRole('searchbox', { name: /buscar contacto/i });

const resultItems = () =>
  within(
    screen.getByRole('list', { name: /resultados del directorio/i }),
  ).getAllByRole('listitem');

const recentItems = () =>
  within(
    screen.getByRole('list', { name: /contactos recientes del directorio/i }),
  ).getAllByRole('listitem');

beforeEach(() => {
  mockedSearch.mockReset();
  mockDirectory([ANA, EXTERNAL]);
});

/**
 * El modal consulta el Directorio de la cuenta activa (`GET /directory-contacts?search=`) y entrega
 * el contacto elegido; qué tarjeta se arma con él se prueba en `CollaboratorsFieldArray.spec.tsx`.
 * Sin texto pide los recientes (`search` vacío): el orden y el tope de 15 los pone el backend.
 */
describe('DirectoryContactsDialog', () => {
  it('al abrirse lista los contactos recientes que devuelve el backend, con el aviso del buscador', async () => {
    renderDialog();

    expect(searchbox()).toHaveValue('');
    const [first] = await waitFor(recentItems);
    expect(within(first).getByText('Lucía Reciente')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Contactos agregados recientemente (hasta 15). Usa el buscador para encontrar cualquier otro.',
      ),
    ).toBeInTheDocument();
    expect(mockedSearch).toHaveBeenCalledTimes(1);
    expect(mockedSearch).toHaveBeenCalledWith('');
  });

  it('cerrado no consulta el Directorio', () => {
    renderDialog(false);

    expect(mockedSearch).not.toHaveBeenCalled();
  });

  it('con el Directorio vacío lo dice en vez de listar', async () => {
    mockedSearch.mockResolvedValue([]);
    renderDialog();

    expect(
      await screen.findByText('Tu directorio está vacío'),
    ).toBeInTheDocument();
  });

  it('el campo indica que se busca por nombre o correo', () => {
    renderDialog();

    expect(
      screen.getByRole('searchbox', {
        name: 'Buscar contacto por nombre o correo',
      }),
    ).toHaveAttribute('placeholder', 'Buscar por nombre o correo');
  });

  it('busca por nombre completo con una sola consulta tras la pausa entre teclas', async () => {
    mockDirectory([ANA]);
    const user = userEvent.setup();
    renderDialog();
    await waitFor(recentItems);

    await user.type(searchbox(), 'Ana García');

    const [first] = await waitFor(resultItems);
    expect(within(first).getByText('Ana García López')).toBeInTheDocument();
    expect(mockedSearch).toHaveBeenCalledTimes(2);
    expect(mockedSearch).toHaveBeenLastCalledWith('Ana García');
  });

  it('la búsqueda trae contactos que no estaban entre los recientes', async () => {
    const user = userEvent.setup();
    renderDialog();
    await waitFor(recentItems);
    expect(screen.queryByText('Ana García López')).not.toBeInTheDocument();

    await user.type(searchbox(), 'ana');

    const [first] = await waitFor(resultItems);
    expect(within(first).getByText('Ana García López')).toBeInTheDocument();
    expect(screen.queryByText('Lucía Reciente')).not.toBeInTheDocument();
  });

  it('al limpiar el buscador vuelve de inmediato el listado inicial', async () => {
    const user = userEvent.setup();
    renderDialog();
    await waitFor(recentItems);
    await user.type(searchbox(), 'ana');
    await waitFor(resultItems);

    await user.clear(searchbox());

    const [first] = recentItems();
    expect(within(first).getByText('Lucía Reciente')).toBeInTheDocument();
    expect(mockedSearch).toHaveBeenLastCalledWith('');
  });

  it('busca por lo escrito, recortado, y lista nombre, apellido y correo con sus dos botones', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(searchbox(), '  garcia ');

    await waitFor(() => expect(mockedSearch).toHaveBeenCalledWith('garcia'));
    const [first] = await waitFor(resultItems);
    expect(within(first).getByText('Ana García López')).toBeInTheDocument();
    expect(
      within(first).getByText('ana.garcia@example.com'),
    ).toBeInTheDocument();
    expect(
      within(first).getByRole('button', { name: /como testigo/i }),
    ).toBeInTheDocument();
    expect(
      within(first).getByRole('button', { name: /como firmante/i }),
    ).toBeInTheDocument();
  });

  it('marca "Sin cuenta" al contacto sin usuario vinculado', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(searchbox(), 'a');

    const [, second] = await waitFor(resultItems);
    expect(within(second).getByText(/sin cuenta/i)).toBeInTheDocument();
  });

  it('sin coincidencias muestra el estado vacío', async () => {
    mockDirectory([]);
    const user = userEvent.setup();
    renderDialog();

    await user.type(searchbox(), 'zzz');

    expect(await screen.findByText('Sin resultados')).toBeInTheDocument();
  });

  it('si la búsqueda falla, lo dice dentro del modal', async () => {
    mockDirectory(new Error('500'));
    const user = userEvent.setup();
    renderDialog();
    await waitFor(recentItems);

    await user.type(searchbox(), 'ana');

    expect(
      await screen.findByText(/no pudimos consultar el directorio/i),
    ).toBeInTheDocument();
  });

  it('se puede elegir directamente un contacto del listado inicial', async () => {
    const user = userEvent.setup();
    const props = renderDialog();

    const [first] = await waitFor(recentItems);
    await user.click(
      within(first).getByRole('button', { name: /como firmante/i }),
    );

    expect(props.onSelectSigner).toHaveBeenCalledWith(RECENT);
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it.each([
    ['firmante', 'onSelectSigner'],
    ['testigo', 'onSelectWitness'],
  ] as const)(
    'elegir como %s entrega el contacto y cierra el modal',
    async (role, handler) => {
      const user = userEvent.setup();
      const props = renderDialog();

      await user.type(searchbox(), 'ana');
      const [first] = await waitFor(resultItems);
      await user.click(
        within(first).getByRole('button', {
          name: new RegExp(`como ${role}`, 'i'),
        }),
      );

      expect(props[handler]).toHaveBeenCalledWith(ANA);
      expect(props.onOpenChange).toHaveBeenCalledWith(false);
    },
  );
});
