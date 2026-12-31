import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '@/test-utils';
import ContactsDialog from './ContactsDialog';
import {
  searchDirectoryContactsRequest,
  type Contact,
} from '../_requests';
import {
  collaboratorFromContact,
  emptyWitness,
  type CollaboratorFormValues,
} from '../_schemas';

jest.mock('../_requests', () => ({
  ...jest.requireActual('../_requests'),
  searchDirectoryContactsRequest: jest.fn(),
}));

const mockedSearch = searchDirectoryContactsRequest as jest.Mock;

const ANA: Contact = {
  id: 'contact-1',
  firstName: 'Ana',
  lastName: 'García López',
  email: 'ana.garcia@example.com',
  linkedUserId: 'user-ana',
};
const EXTERNAL: Contact = {
  id: 'contact-2',
  firstName: 'Carlos',
  lastName: 'Hernández',
  email: 'carlos@externo.mx',
  linkedUserId: null,
};
const RECENT: Contact = {
  id: 'contact-3',
  firstName: 'Lucía',
  lastName: 'Reciente',
  email: 'lucia@example.com',
  linkedUserId: 'user-lucia',
};

function renderDialog(open = true, collaborators: CollaboratorFormValues[] = []) {
  const props = {
    onOpenChange: jest.fn(),
    onSelectSigner: jest.fn(),
    onSelectWitness: jest.fn(),
    collaborators,
  };
  renderWithProviders(<ContactsDialog open={open} {...props} />);
  return props;
}

/** Responde los recientes sin texto y `matches` con texto, como el backend. */
function mockContacts(matches: Contact[] | Error) {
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
    screen.getByRole('list', { name: /resultados de contactos/i }),
  ).getAllByRole('listitem');

const recentItems = () =>
  within(
    screen.getByRole('list', { name: /contactos recientes/i }),
  ).getAllByRole('listitem');

beforeEach(() => {
  mockedSearch.mockReset();
  mockContacts([ANA, EXTERNAL]);
});

/**
 * El modal consulta los contactos de la cuenta activa (`GET /directory-contacts?search=`) y entrega
 * el contacto elegido; qué tarjeta se arma con él se prueba en `CollaboratorsFieldArray.spec.tsx`.
 * Sin texto pide los recientes (`search` vacío): el orden y el tope de 15 los pone el backend.
 */
describe('ContactsDialog', () => {
  it('al abrirse lista los contactos recientes que devuelve el backend', async () => {
    renderDialog();

    expect(searchbox()).toHaveValue('');
    const [first] = await waitFor(recentItems);
    expect(within(first).getByText('Lucía Reciente')).toBeInTheDocument();
    expect(mockedSearch).toHaveBeenCalledTimes(1);
    expect(mockedSearch).toHaveBeenCalledWith('');
  });

  it('cerrado no consulta los contactos', () => {
    renderDialog(false);

    expect(mockedSearch).not.toHaveBeenCalled();
  });

  it('sin contactos lo dice en vez de listar', async () => {
    mockedSearch.mockResolvedValue([]);
    renderDialog();

    expect(
      await screen.findByText('No tienes contactos'),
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
    mockContacts([ANA]);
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

  it.each([
    [
      'el mismo contacto, aunque su correo haya cambiado',
      collaboratorFromContact({ ...RECENT, email: 'otra@example.com' }, 'SIGNER'),
      'Agregado como firmante',
    ],
    [
      'un participante manual con el mismo correo',
      { ...emptyWitness(), email: ' LUCIA@example.com ' },
      'Agregado como testigo',
    ],
  ])('no permite agregar dos veces: %s', async (_case, added, label) => {
    renderDialog(true, [added]);

    const [first] = await waitFor(recentItems);

    expect(within(first).getByText(label)).toBeInTheDocument();
    expect(within(first).queryByRole('button')).not.toBeInTheDocument();
  });

  it('sin coincidencias muestra el estado vacío', async () => {
    mockContacts([]);
    const user = userEvent.setup();
    renderDialog();

    await user.type(searchbox(), 'zzz');

    expect(await screen.findByText('Sin resultados')).toBeInTheDocument();
  });

  it('si la búsqueda falla, lo dice dentro del modal', async () => {
    mockContacts(new Error('500'));
    const user = userEvent.setup();
    renderDialog();
    await waitFor(recentItems);

    await user.type(searchbox(), 'ana');

    expect(
      await screen.findByText(/no pudimos consultar tus contactos/i),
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
    expect(props.onOpenChange).not.toHaveBeenCalled();
  });

  it.each([
    ['firmante', 'onSelectSigner'],
    ['testigo', 'onSelectWitness'],
  ] as const)(
    'elegir como %s entrega el contacto y mantiene abierto el modal',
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
      expect(props.onOpenChange).not.toHaveBeenCalled();
    },
  );
});
