import { useForm } from 'react-hook-form';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '@/test-utils';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import CollaboratorsFieldArray from './CollaboratorsFieldArray';
import IncludeMeAsSignerField from './IncludeMeAsSignerField';
import {
  emptySigner,
  type CreateDocumentSignaturesFormValues,
} from '../_schemas';
import {
  searchDirectoryContactsRequest,
  type DirectoryContact,
} from '../_requests';

jest.mock('@/lib/hooks/useCurrentUser');
jest.mock('../_requests', () => ({
  ...jest.requireActual('../_requests'),
  searchDirectoryContactsRequest: jest.fn(),
}));

const mockedSearchDirectory = searchDirectoryContactsRequest as jest.Mock;

const mockedUseCurrentUser = useCurrentUser as jest.MockedFunction<
  typeof useCurrentUser
>;

const CURRENT_USER = {
  firstName: 'Creador',
  lastName: 'Uno',
  email: 'creador@correo.com',
};

function signers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    ...emptySigner(),
    firstName: `Firmante${i}`,
    lastName: 'Apellido',
    email: `firmante${i}@correo.com`,
  }));
}

function Harness({
  signerCount,
  requiresOrder,
  showParticipantOptions = false,
}: {
  signerCount: number;
  requiresOrder: boolean;
  showParticipantOptions?: boolean;
}) {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({
    defaultValues: {
      requiresApproval: false,
      includeMeAsSigner: false,
      requiresOrder,
      collaborators: signers(signerCount),
    },
  });

  return <CollaboratorsFieldArray control={control} showParticipantOptions={showParticipantOptions} />;
}

/**
 * Monta la lista JUNTO al checkbox real, no con un booleano simulado: la historia es justamente
 * que marcar y desmarcar la opción cree y elimine la tarjeta, así que la prueba tiene que pasar
 * por el mismo control que usa la pantalla.
 */
function SelfSignerHarness({
  initialCollaborators = [],
}: {
  initialCollaborators?: CreateDocumentSignaturesFormValues['collaborators'];
}) {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({
    defaultValues: {
      signatureType: 'SIMPLE',
      requiresApproval: false,
      includeMeAsSigner: false,
      requiresOrder: false,
      collaborators: initialCollaborators,
    },
  });

  return (
    <>
      <CollaboratorsFieldArray control={control} />
      <IncludeMeAsSignerField control={control} />
    </>
  );
}

const includeMeCheckbox = () =>
  screen.getByRole('checkbox', { name: /incluirme como firmante/i });

/** Las tarjetas propias se distinguen por su insignia "Tú" (ver `CollaboratorFormItem`). */
const selfCards = () => screen.queryAllByText('Tú');

beforeEach(() => {
  mockedUseCurrentUser.mockReturnValue({
    data: CURRENT_USER,
  } as ReturnType<typeof useCurrentUser>);
});

describe('CollaboratorsFieldArray', () => {
  it.each([0, 1, 2, 3])('muestra la tarjeta de orden solo desde dos firmantes (%i)', (signerCount) => {
    renderWithProviders(<Harness signerCount={signerCount} requiresOrder={false} showParticipantOptions />);
    const order = screen.queryByRole('switch', { name: '¿Quieres firmar en orden?' });
    if (signerCount >= 2) {
      expect(order).toBeVisible();
      expect(order).not.toBeChecked();
    } else {
      expect(order).not.toBeInTheDocument();
    }
  });

  it('al activar el orden muestra las posiciones de los firmantes', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness signerCount={2} requiresOrder={false} showParticipantOptions />);
    await user.click(screen.getByRole('switch', { name: '¿Quieres firmar en orden?' }));
    expect(screen.getByLabelText('Posición 1')).toBeVisible();
    expect(screen.getByLabelText('Posición 2')).toBeVisible();
  });

  it('muestra el aviso de firmantes y oculta la sección cuando no hay testigos', () => {
    renderWithProviders(<Harness signerCount={0} requiresOrder={false} />);
    expect(within(screen.getByRole('region', { name: 'Firmantes (0)' })).getByText('¿Quiénes firmarán este documento?')).toBeVisible();
    expect(screen.getByText('Agrega al menos un firmante para continuar.')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Testigos (0)' })).not.toBeInTheDocument();
    expect(screen.queryByText('Los testigos solo visualizan el flujo sin firmar.')).not.toBeInTheDocument();
    expect(screen.queryByText('Visualizan el flujo, no firman')).not.toBeInTheDocument();
  });

  it('con requiresOrder activo y 2 firmantes: muestra drag handles y el índice de posición', () => {
    renderWithProviders(<Harness signerCount={2} requiresOrder />);

    expect(
      screen.getAllByRole('button', { name: /arrastrar para reordenar/i }),
    ).toHaveLength(2);
    expect(screen.getByLabelText('Posición 1')).toBeInTheDocument();
    expect(screen.getByLabelText('Posición 2')).toBeInTheDocument();
  });

  it('con requiresOrder activo pero solo 1 firmante: no muestra drag handles ni índice (lista estándar)', () => {
    renderWithProviders(<Harness signerCount={1} requiresOrder />);

    expect(
      screen.queryByRole('button', { name: /arrastrar para reordenar/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Posición \d+$/)).not.toBeInTheDocument();
  });

  it('con 2 firmantes pero requiresOrder inactivo: no muestra drag handles ni índice (lista estándar)', () => {
    renderWithProviders(<Harness signerCount={2} requiresOrder={false} />);

    expect(
      screen.queryByRole('button', { name: /arrastrar para reordenar/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Posición \d+$/)).not.toBeInTheDocument();
  });
});

/**
 * Historia "Crear y eliminar automáticamente el participante Usuario firmante": marcar la opción
 * tiene que producir la tarjeta en el momento —antes solo se agregaba al enviar, así que el
 * usuario marcaba y no veía nada— y desmarcarla tiene que quitarla.
 */
describe('CollaboratorsFieldArray · "Incluirme como firmante"', () => {
  it('al marcar la opción, agrega la tarjeta del usuario en sesión con sus datos', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SelfSignerHarness />);

    expect(selfCards()).toHaveLength(0);

    await user.click(includeMeCheckbox());

    await waitFor(() => expect(selfCards()).toHaveLength(1));
    expect(screen.getByText('Creador Uno')).toBeVisible();
    expect(screen.getByText('creador@correo.com')).toBeVisible();
  });

  it('la tarjeta propia se muestra en solo lectura: sus datos vienen del perfil', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SelfSignerHarness />);

    await user.click(includeMeCheckbox());

    expect(await screen.findByText('creador@correo.com')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('al desmarcar la opción, elimina la tarjeta', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SelfSignerHarness />);

    await user.click(includeMeCheckbox());
    await waitFor(() => expect(selfCards()).toHaveLength(1));

    await user.click(includeMeCheckbox());

    await waitFor(() => expect(selfCards()).toHaveLength(0));
    expect(screen.queryByText('creador@correo.com')).toBeNull();
  });

  it('marcar y desmarcar varias veces no acumula tarjetas duplicadas', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SelfSignerHarness />);

    for (let round = 0; round < 3; round += 1) {
      await user.click(includeMeCheckbox());
      await waitFor(() => expect(selfCards()).toHaveLength(1));
      await user.click(includeMeCheckbox());
      await waitFor(() => expect(selfCards()).toHaveLength(0));
    }

    await user.click(includeMeCheckbox());

    await waitFor(() => expect(selfCards()).toHaveLength(1));
  });

  it('no toca a los participantes capturados a mano', async () => {
    const user = userEvent.setup();
    const manual = {
      ...emptySigner(),
      firstName: 'Manual',
      lastName: 'Apellido',
      email: 'manual@correo.com',
    };
    renderWithProviders(<SelfSignerHarness initialCollaborators={[manual]} />);

    await user.click(includeMeCheckbox());
    await waitFor(() => expect(selfCards()).toHaveLength(1));
    expect(screen.getByText('manual@correo.com')).toBeInTheDocument();

    await user.click(includeMeCheckbox());

    await waitFor(() => expect(selfCards()).toHaveLength(0));
    expect(screen.getByText('manual@correo.com')).toBeInTheDocument();
  });

  // Sin esto el botón se sentiría roto: al quitar solo la tarjeta, el checkbox seguiría marcado y
  // el efecto la volvería a agregar en el render siguiente.
  it('quitar la tarjeta con su botón de cerrar también desmarca la opción', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SelfSignerHarness />);

    await user.click(includeMeCheckbox());
    await waitFor(() => expect(selfCards()).toHaveLength(1));

    await user.click(
      screen.getByRole('button', { name: /quitarme como firmante/i }),
    );

    await waitFor(() => expect(selfCards()).toHaveLength(0));
    expect(includeMeCheckbox()).not.toBeChecked();
  });

  it('con el perfil aún sin cargar, marcar la opción no agrega una tarjeta vacía', async () => {
    mockedUseCurrentUser.mockReturnValue({
      data: undefined,
    } as ReturnType<typeof useCurrentUser>);
    const user = userEvent.setup();
    renderWithProviders(<SelfSignerHarness />);

    await user.click(includeMeCheckbox());

    await waitFor(() => expect(includeMeCheckbox()).toBeChecked());
    expect(selfCards()).toHaveLength(0);
  });
});

/**
 * Historia "Crear componentes UI para selección y alta de contactos desde Directorio": sólo
 * interfaz. El botón abre el modal y cada tarjeta capturada a mano trae su checkbox.
 */
describe('CollaboratorsFieldArray · Directorio', () => {
  const addToDirectoryCheckboxes = () =>
    screen.queryAllByRole('checkbox', { name: /guardar en directorio/i });

  it('muestra el botón Directorio junto a Agregar', () => {
    renderWithProviders(<Harness signerCount={0} requiresOrder={false} />);

    for (const name of ['Agregar', 'Directorio']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it('al hacer clic en Directorio abre el modal', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness signerCount={0} requiresOrder={false} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Directorio' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: /buscar contacto/i }),
    ).toBeInTheDocument();
  });

  it('agrega y edita un testigo sin mostrar la casilla de guardar en directorio', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness signerCount={1} requiresOrder={false} />);
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    const editor = screen.getByRole('region', { name: 'Agregar participante' });
    await user.click(within(editor).getByRole('button', { name: 'Testigo' }));
    expect(addToDirectoryCheckboxes()).toHaveLength(0);
    await user.type(within(editor).getByLabelText(/nombre\(s\)/i), 'Ana');
    await user.type(within(editor).getByLabelText(/apellido/i), 'García');
    await user.type(within(editor).getByLabelText(/correo electrónico/i), 'ana@correo.com');
    expect(within(editor).getByText('Recibirá copia y seguimiento del documento, pero no firmará.')).toBeVisible();
    expect(within(editor).queryByLabelText(/función o relación/i)).not.toBeInTheDocument();
    await user.click(within(editor).getByRole('button', { name: 'Agregar' }));
    const witnesses = screen.getByRole('region', { name: 'Testigos (1)' });
    expect(within(witnesses).getByText('Ana García')).toBeVisible();
    await user.click(within(witnesses).getByRole('button', { name: 'Editar' }));
    expect(addToDirectoryCheckboxes()).toHaveLength(0);
    expect(screen.queryByLabelText(/función o relación/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(within(witnesses).getByRole('button', { name: 'Eliminar' }));
    expect(screen.queryByRole('region', { name: /testigos/i })).not.toBeInTheDocument();
  });

  it('cancelar la edición conserva los datos y no añade participantes incompletos', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness signerCount={1} requiresOrder={false} />);
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    await user.clear(screen.getByLabelText(/nombre\(s\)/i));
    await user.type(screen.getByLabelText(/nombre\(s\)/i), 'Cambio');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('Firmante0 Apellido')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    await user.click(within(screen.getByRole('region', { name: 'Agregar participante' })).getByRole('button', { name: 'Agregar' }));
    expect(await screen.findByText(/ingresa el nombre/i)).toBeVisible();
    expect(screen.getByRole('region', { name: 'Firmantes (1)' })).toBeVisible();
  });

  it('la tarjeta propia no trae el checkbox', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SelfSignerHarness />);

    await user.click(includeMeCheckbox());

    await waitFor(() => expect(selfCards()).toHaveLength(1));
    expect(addToDirectoryCheckboxes()).toHaveLength(0);
  });
});

/**
 * Historia "Enviar colaboradores desde Directorio mediante usuario vinculado al crear un
 * documento": elegir un contacto en el modal agrega su tarjeta.
 */
describe('CollaboratorsFieldArray · elegir del Directorio', () => {
  const ANA: DirectoryContact = {
    id: 'contact-1',
    firstName: 'Ana',
    lastName: 'García',
    email: 'ana@example.com',
    linkedUserId: 'user-ana',
  };

  async function pickFromDirectory(
    contact: DirectoryContact,
    role: 'firmante' | 'testigo',
  ) {
    mockedSearchDirectory.mockResolvedValue([contact]);
    const user = userEvent.setup();
    renderWithProviders(<Harness signerCount={0} requiresOrder={false} />);

    await user.click(screen.getByRole('button', { name: 'Directorio' }));
    await user.type(
      await screen.findByRole('searchbox', { name: /buscar contacto/i }),
      'ana',
    );
    await user.click(
      await screen.findByRole('button', {
        name: new RegExp(`como ${role}`, 'i'),
      }),
    );
    expect(await screen.findByText(`Agregado como ${role}`)).toBeVisible();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Cerrar' }).at(-1)!);
  }

  it('un contacto con usuario vinculado se agrega como firmante del Directorio, en solo lectura', async () => {
    await pickFromDirectory(ANA, 'firmante');

    const group = screen.getByRole('region', { name: 'Firmantes (1)' });
    expect(within(group).getByText('Ana García')).toBeVisible();
    expect(within(group).getByText('Directorio')).toBeVisible();
    expect(within(group).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('como testigo del Directorio no pide RFC', async () => {
    await pickFromDirectory(ANA, 'testigo');
    const group = screen.getByRole('region', { name: 'Testigos (1)' });
    expect(group).toHaveTextContent('Ana García');
    expect(screen.queryByLabelText(/rfc/i)).not.toBeInTheDocument();
    expect(within(group).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('un contacto sin usuario vinculado se agrega como captura manual editable', async () => {
    await pickFromDirectory({ ...ANA, linkedUserId: null }, 'testigo');
    const group = screen.getByRole('region', { name: 'Testigos (1)' });
    expect(within(group).queryByText('Directorio')).not.toBeInTheDocument();
    await userEvent.setup().click(within(group).getByRole('button', { name: 'Editar' }));
    expect(screen.getByDisplayValue('Ana')).toBeEnabled();
    expect(screen.queryByRole('checkbox', { name: /guardar en directorio/i })).not.toBeInTheDocument();
  });
});
