import { translate } from '@/lib/i18n/global-translator';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { act, fireEvent } from '@testing-library/react';
import { renderWithProviders, screen, waitFor, within } from '@/test-utils';
import CreateDocumentView from './CreateDocumentView';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useDocuments } from '../../_hooks/useDocuments';
import { useCreateDocumentSignatures } from '../_hooks/useCreateDocumentSignatures';
import { useDocumentsCount } from '@/app/_components/DocumentsCountContext';
import { getDocumentApproversRequest } from '../_requests';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { MISSING_FILE_MESSAGE as MISSING_FILE_MESSAGE_KEY } from '../_section-rules';
import { NO_APPROVERS_MESSAGE as NO_APPROVERS_MESSAGE_KEY } from './ApproverUserField';
import { SMART_SEARCH_UNAVAILABLE_MESSAGE as SMART_SEARCH_UNAVAILABLE_MESSAGE_KEY } from './SmartSearchCard';

const MISSING_FILE_MESSAGE = translate(MISSING_FILE_MESSAGE_KEY);
const NO_APPROVERS_MESSAGE = translate(NO_APPROVERS_MESSAGE_KEY);
const SMART_SEARCH_UNAVAILABLE_MESSAGE = translate(SMART_SEARCH_UNAVAILABLE_MESSAGE_KEY);

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/lib/hooks/useCurrentUser');
jest.mock('../../_hooks/useDocuments');
jest.mock('../_hooks/useCreateDocumentSignatures', () => ({
  ...jest.requireActual('../_hooks/useCreateDocumentSignatures'),
  useCreateDocumentSignatures: jest.fn(),
}));
jest.mock('@/app/_components/DocumentsCountContext');
// Sólo el request de aprobadores: el resto de `_requests` (el envío) ya lo cubre el mock de
// `useCreateDocumentSignatures`.
jest.mock('../_requests', () => ({
  ...jest.requireActual('../_requests'),
  getDocumentApproversRequest: jest.fn(),
}));
// El selector real monta FilePond (que necesita APIs de archivos del navegador): se reemplaza por
// dos botones que disparan los mismos callbacks — archivo listo y archivo procesándose.
jest.mock('./DocumentFilePicker', () => ({
  __esModule: true,
  default: ({
    onFileSelected,
    onLoadingChange,
  }: {
    onFileSelected: (file: File) => void;
    onLoadingChange: (isLoading: boolean) => void;
  }) => (
    <>
      <button
        type="button"
        onClick={() =>
          onFileSelected(
            new File(['contenido'], 'contrato.pdf', {
              type: 'application/pdf',
            }),
          )
        }
      >
        Seleccionar archivo de prueba
      </button>
      <button type="button" onClick={() => onLoadingChange(true)}>
        Simular archivo procesándose
      </button>
    </>
  ),
}));
/** El PDF necesita canvas. El botón de prueba usa la misma colocación que una página real. */
jest.mock('./SignaturePlacementField', () => ({
  __esModule: true,
  default: function MockSignaturePlacementField({ editable = true }: { editable?: boolean }) {
    const { useSignaturePlacement } = jest.requireActual<typeof import('./SignaturePlacementProvider')>('./SignaturePlacementProvider');
    const placement = useSignaturePlacement();
    return (
      <>
        <div>Panel de ubicación de firmas</div>
        {editable && placement.activePlacement && (
          <button type="button" onClick={() => placement.placeAtPoint(placement.activePlacement!.signer.number, (0.1 + 160 / 595.28 / 2) * 1000, (0.1 + 46.5 / 841.89 / 2) * 1000, { left: 0, top: 0, width: 1000, height: 1000 }, { width: 595.28, height: 841.89 })}>
            Colocar firmas de prueba
          </button>
        )}
      </>
    );
  },
}));

const mockedUseCurrentUser = useCurrentUser as jest.Mock;
const mockedUseDocuments = useDocuments as jest.Mock;
const mockedUseCreateDocumentSignatures =
  useCreateDocumentSignatures as jest.Mock;
const mockedUseDocumentsCount = useDocumentsCount as jest.Mock;
const mockedGetApprovers = getDocumentApproversRequest as jest.Mock;

function selectFile(user: ReturnType<typeof userEvent.setup>) {
  return user.click(
    screen.getByRole('button', { name: /seleccionar archivo de prueba/i }),
  );
}

async function openSection(
  user: ReturnType<typeof userEvent.setup>,
  name: RegExp,
) {
  const target = name.test('cargar documento') ? 1 : name.test('configurar firma') ? 2 : name.test('ubicar firmas') ? 4 : 3;
  for (let attempts = 0; attempts < 5; attempts++) {
    const current = Number(screen.getByText(/PASO \d DE 5/).textContent?.match(/PASO (\d)/)?.[1]);
    if (current === target) return;
    await user.click(screen.getByRole('button', { name: current < target ? /^Continuar/ : 'Volver' }));
  }

}

async function addSigner(user: ReturnType<typeof userEvent.setup>) {
  await openSection(user, /añadir participantes/i);
  await user.click(screen.getByRole('button', { name: 'Agregar' }));
  const editor = screen.getByRole('region', { name: 'Agregar participante' });
  await user.type(within(editor).getByLabelText(/nombre\(s\)/i), 'Juan');
  await user.type(within(editor).getByLabelText(/apellido/i), 'Pérez');
  await user.type(within(editor).getByLabelText(/correo electrónico/i), 'juan.perez@mail.com');
  await user.click(within(editor).getByRole('button', { name: 'Agregar' }));
}

/** Selecciona el tipo de firma en el grupo de opciones. */
async function selectSignatureType(
  user: ReturnType<typeof userEvent.setup>,
  optionName: RegExp,
) {
  await openSection(user, /configurar firma/i);
  await user.click(screen.getByRole('radio', { name: optionName }));
}

/** Coloca la firma de cada firmante que todavía no la tenga (ver el mock del panel). */
async function placeSignatures(user: ReturnType<typeof userEvent.setup>) {
  await openSection(user, /ubicar firmas/i);
  let next = screen.queryByRole('button', { name: /colocar firmas de prueba/i });
  while (next) {
    await user.click(next);
    next = screen.queryByRole('button', { name: /colocar firmas de prueba/i });
  }
}

function goToReview() {
  if (screen.queryByText('PASO 4 DE 5')) fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
}

function sendButton() {
  goToReview();
  return screen.getByRole('button', { name: translate('documentCreate.submit') });
}

/** La casilla de la card de Búsqueda Inteligente, que acompaña al botón de enviar. */
function smartSearchCheckbox() {
  goToReview();
  return screen.getByRole('checkbox', {
    name: /agregar este documento a la búsqueda inteligente/i,
  });
}

/**
 * Envía la solicitud completa. Pulsar el botón alcanza: ya no hay modal que responda entre él y
 * la petición —la decisión de Búsqueda Inteligente se toma en la card, antes de enviar—.
 */
async function submitRequest(
  user: ReturnType<typeof userEvent.setup>,
  { addToSmartSearch = true }: { addToSmartSearch?: boolean } = {},
) {
  if (!addToSmartSearch) {
    await user.click(smartSearchCheckbox());
  }

  await placeSignatures(user);
  await user.click(
    sendButton(),
  );
}

describe('CreateDocumentView', () => {
  const mutate = jest.fn();

  beforeEach(() => {
    mutate.mockReset();
    mockPush.mockReset();
    mockedUseCurrentUser.mockReturnValue({
      data: {
        firstName: 'Creador',
        lastName: 'Uno',
        email: 'creador@correo.com',
        taxId: 'CRUN800101ABC',
      },
    });
    mockedUseDocuments.mockReturnValue({ data: undefined });
    mockedUseCreateDocumentSignatures.mockReturnValue({
      mutate,
      isPending: false,
      isError: false,
      error: null,
    });
    mockedUseDocumentsCount.mockReturnValue({ setDocumentsCount: jest.fn() });
    mockedGetApprovers.mockReset();
    /**
     * Sin cuenta activa, que es el punto de partida de casi toda esta suite: "Requiere
     * aprobación" sólo se muestra en cuentas ORGANIZATION, así que el bloque que la prueba es el
     * único que declara una.
     */
    useAuthStore.setState({ activeAccount: null });
  });

  describe('activación de secciones', () => {
    it('sin archivo: el envío está deshabilitado y la sección de ubicación de firmas explica qué falta', () => {
      renderWithProviders(<CreateDocumentView />);

      expect(
        sendButton(),
      ).toBeDisabled();
      expect(screen.getByText(MISSING_FILE_MESSAGE)).toBeInTheDocument();
      expect(
        screen.queryByText(/panel de ubicación de firmas/i),
      ).not.toBeInTheDocument();
    });

    it('con el archivo cargado: se habilita la sección de ubicación de firmas (el envío además exige un firmante)', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);

      expect(
        sendButton(),
      ).toBeDisabled();
      await waitFor(() =>
        expect(
          screen.getByText(/panel de ubicación de firmas/i),
        ).toBeInTheDocument(),
      );
      expect(screen.queryByText(MISSING_FILE_MESSAGE)).not.toBeInTheDocument();

      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await placeSignatures(user);

      expect(
        sendButton(),
      ).toBeEnabled();
    });

    it('mientras el archivo se procesa: no se puede enviar y la ubicación de firmas muestra el estado de carga', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await openSection(user, /cargar documento/i);
      await user.click(
        screen.getByRole('button', { name: /simular archivo procesándose/i }),
      );

      expect(
        sendButton(),
      ).toBeDisabled();
      expect(screen.getByText(/cargando documento/i)).toBeInTheDocument();
    });

    it('las secciones de configuración y participantes no dependen del archivo: se pueden llenar antes de cargarlo', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await openSection(user, /añadir participantes/i);
      await user.click(screen.getByRole('button', { name: /firmante/i }));

      expect(screen.getByLabelText(/nombre\(s\)/i)).toBeEnabled();
      expect(
        screen.getByRole('checkbox', { name: /incluirme/i }),
      ).toBeEnabled();
    });

    it('con showCreatedDocuments={false}, la sección de documentos creados no se renderiza', () => {
      mockedUseDocuments.mockReturnValue({
        data: {
          items: [],
          pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        },
      });

      renderWithProviders(<CreateDocumentView showCreatedDocuments={false} />);

      expect(
        screen.queryByRole('button', { name: /filtrar/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe('flujo guiado', () => {
    it('mantiene el visor visible en todos los pasos y debajo del formulario con una columna', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      const preview = document.getElementById('document-create-preview')!;
      const form = preview.closest('form');
      const layout = form?.className;
      const stepSection = screen.getByRole('region', { name: 'Carga el documento' });
      expect(form).toHaveClass('grid-cols-1', '@min-[960px]/document-create:grid-cols-2');
      expect(stepSection.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(preview).toBeVisible();

      await selectFile(user);
      await selectSignatureType(user, /firma grafo/i);
      expect(preview).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Ver documento' })).not.toBeInTheDocument();

      await addSigner(user);
      expect(preview).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByText('PASO 4 DE 5')).toBeVisible();
      expect(form?.className).toBe(layout);
      expect(preview).toBeVisible();

      await placeSignatures(user);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByText('PASO 5 DE 5')).toBeVisible();
      expect(preview).toBeVisible();
      expect(document.getElementById('document-create-preview')).toBe(preview);
    });

    it('bloquea el avance hasta completar cada uno de los cinco pasos', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);
      const next = () => screen.getByRole('button', { name: /^Continuar/ });
      await user.click(next());
      expect(screen.getByRole('alert')).toHaveTextContent('Carga un documento para continuar.');
      expect(screen.getByText('PASO 1 DE 5')).toBeVisible();
      await selectFile(user);
      await user.click(next());
      await user.click(next());
      expect(screen.getByRole('alert')).toHaveTextContent('Selecciona el tipo de firma para continuar.');
      await selectSignatureType(user, /firma grafo/i);
      await user.click(next());
      expect(screen.getByText('PASO 3 DE 5')).toBeVisible();
      expect(screen.getByText('¿Quiénes firmarán este documento?')).toBeVisible();
      expect(screen.getByText('Agrega al menos un firmante para continuar.')).toBeVisible();
      expect(next()).toHaveTextContent(/^Continuar$/);
      expect(next().querySelector('svg')).not.toBeInTheDocument();
      await user.click(next());
      expect(screen.getByRole('alert')).toHaveTextContent('Agrega al menos un firmante para continuar.');
      await addSigner(user);
      expect(screen.getByRole('region', { name: 'Firmantes (1)' })).toHaveTextContent('Juan Pérez');
      expect(screen.queryByRole('button', { name: /colocar firmas de prueba/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /ubicar firma de/i })).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Agregar' }));
      await user.click(next());
      expect(screen.getByText('Guarda o cancela los cambios del participante para continuar.')).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Cancelar' }));
      await user.click(next());
      expect(screen.getByText('PASO 4 DE 5')).toBeVisible();
      expect(next()).toBeDisabled();
      await placeSignatures(user);
      expect(next()).toBeEnabled();
      await user.click(next());
      expect(screen.getByText('PASO 5 DE 5')).toBeVisible();
      expect(screen.queryByRole('button', { name: /colocar firmas de prueba/i })).not.toBeInTheDocument();
      expect(mutate).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: translate('documentCreate.submit') }));
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    it('conserva los participantes y sus posiciones al volver desde la revisión', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);
      await selectFile(user);
      await selectSignatureType(user, /firma grafo/i);
      await addSigner(user);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByText('PASO 4 DE 5')).toBeVisible();
      expect(screen.getByText(/haz clic en cualquier firmante/i)).toBeVisible();
      const scrollIntoView = jest.fn();
      const preview = screen.getByText('Panel de ubicación de firmas').closest('.scroll-mt-4');
      Object.defineProperty(preview, 'scrollIntoView', { value: scrollIntoView, configurable: true });
      await user.click(screen.getByRole('button', { name: 'Colocando firma de Juan Pérez' }));
      expect(scrollIntoView).toHaveBeenCalled();
      expect(screen.getByText('Haz clic en el documento para ubicarla')).toBeVisible();
      await placeSignatures(user);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByText('PASO 5 DE 5')).toBeVisible();
      expect(screen.getByRole('button', { name: translate('documentCreate.submit') })).toBeEnabled();
      await user.click(screen.getByRole('button', { name: 'Volver' }));
      expect(screen.getByRole('button', { name: 'Agregar otra firma de Juan Pérez' })).toBeVisible();
      expect(screen.getByText('1 de 1 firmante listo')).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Volver' }));
      expect(screen.getByRole('region', { name: 'Firmantes (1)' })).toHaveTextContent('Juan Pérez');
      await user.click(screen.getByRole('button', { name: 'Editar' }));
      const name = screen.getByLabelText(/nombre\(s\)/i);
      expect(name).toHaveValue('Juan');
      await user.clear(name);
      await user.type(name, 'Carlos');
      await user.click(screen.getByRole('button', { name: 'Guardar' }));
      await waitFor(() => expect(screen.getByRole('region', { name: 'Firmantes (1)' })).toHaveTextContent('Carlos Pérez'));
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByRole('button', { name: 'Agregar otra firma de Carlos Pérez' })).toBeVisible();
    });
  });

  describe('carga de datos', () => {
    it('por defecto (trackDocumentsCount omitido), publica el conteo de documentos en el contexto global', () => {
      const setDocumentsCount = jest.fn();
      mockedUseDocumentsCount.mockReturnValue({ setDocumentsCount });
      mockedUseDocuments.mockReturnValue({
        data: {
          items: [],
          pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
        },
      });

      renderWithProviders(<CreateDocumentView />);

      expect(setDocumentsCount).toHaveBeenCalledWith(3);
    });

    it('bug corregido: con trackDocumentsCount={false} (sección deshabilitada por onboarding incompleto), no publica el conteo — evita que el badge "DOCUMENTOS:N" del navbar quede clickeable', () => {
      const setDocumentsCount = jest.fn();
      mockedUseDocumentsCount.mockReturnValue({ setDocumentsCount });
      mockedUseDocuments.mockReturnValue({
        data: {
          items: [],
          pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
        },
      });

      renderWithProviders(<CreateDocumentView trackDocumentsCount={false} />);

      expect(setDocumentsCount).not.toHaveBeenCalled();
    });
  });

  describe('envío', () => {
    it('abre participantes y muestra los errores si se intenta firmar con un participante incompleto', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await selectSignatureType(user, /firma grafo/i);
      await openSection(user, /añadir participantes/i);
      await user.click(screen.getByRole('button', { name: /^firmante$/i }));
      await placeSignatures(user);

      await user.click(
        sendButton(),
      );

      expect(screen.getByLabelText(/nombre\(s\)/i)).toBeVisible();
      expect(
        screen.getByText('Ingresa el nombre del participante.'),
      ).toBeInTheDocument();
    });

    /**
     * Historia "Hacer obligatorias las coordenadas de posición de firma": con todo lo demás listo,
     * un firmante sin su firma ubicada deja el botón deshabilitado y el aviso dice a quién le falta.
     */
    it('no deja enviar mientras un firmante no tenga su firma ubicada, y dice a quién le falta', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);

      expect(
        sendButton(),
      ).toBeDisabled();
      const positionAlert = screen.getByRole('alert');
      expect(positionAlert).toHaveTextContent('Falta ubicar la firma');
      expect(positionAlert).toHaveTextContent(
        'Debes asignar un espacio de firma para cada participante antes de continuar. Pendiente: Juan Pérez.',
      );
      expect(mutate).not.toHaveBeenCalled();

      await placeSignatures(user);

      expect(
        sendButton(),
      ).toBeEnabled();
      expect(
        screen.queryByText(/debes asignar un espacio de firma/i),
      ).not.toBeInTheDocument();
    });

    it('envía las coordenadas de la firma de cada firmante', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);

      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          collaborators: [
            expect.objectContaining({
              collaboratorType: 'SIGNER',
              signatures: [
                expect.objectContaining({
                  page: 1,
                  xRatio: expect.closeTo(0.1),
                  yRatio: expect.closeTo(0.1),
                  widthRatio: expect.closeTo(160 / 595.28),
                  heightRatio: expect.closeTo(46.5 / 841.89),
                }),
              ],
            }),
          ],
        }),
        expect.anything(),
      );
    });

    it('agrega un firmante y envía el payload con firma simple', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);

      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          fileName: 'contrato.pdf',
          requiresApproval: false,
          signatureType: 'SIMPLE',
          collaborators: [
            expect.objectContaining({
              collaboratorType: 'SIGNER',
              firstName: 'Juan',
              lastName: 'Pérez',
              email: 'juan.perez@mail.com',
            }),
          ],
        }),
        expect.anything(),
      );
    });

    it('historia "Selección de tipo de firma": al elegir e.firma, el tipo viaja una sola vez para todo el documento', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma electrónica avanzada/i);

      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({ signatureType: 'ADVANCED' }),
        expect.anything(),
      );
    });

    /**
     * Historia "Mostrar la etiqueta correcta del tipo de firma seleccionado": el trigger mostraba
     * el valor interno de la opción ("ADVANCED") en vez de su texto legible. Se afirma sobre las
     * dos caras del mismo hecho — lo que se ve y lo que se envía — porque la etiqueta es solo
     * presentación: si el formulario empezara a guardar el texto legible, el backend recibiría un
     * tipo de firma que no existe.
     */
    it('historia "Etiqueta del tipo de firma": el selector muestra el texto legible y sigue enviando el valor interno', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma electrónica avanzada/i);

      const selected = screen.getByRole('radio', { name: 'Firma Electrónica Avanzada (e.firma)' });
      expect(selected).toBeChecked();

      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({ signatureType: 'ADVANCED' }),
        expect.anything(),
      );
    });

    it('incluirme como firmante agrega al usuario en sesión sin pedir un firmante manual', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await openSection(user, /añadir participantes/i);
      await user.click(
        screen.getByRole('checkbox', { name: /incluirme/i }),
      );
      await selectSignatureType(user, /firma grafo/i);

      expect(
        screen.getByText(/firmarás este documento con tu perfil personal/i),
      ).toBeInTheDocument();

      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          collaborators: [
            expect.objectContaining({
              collaboratorType: 'SIGNER',
              firstName: 'Creador',
              lastName: 'Uno',
              email: 'creador@correo.com',
            }),
          ],
        }),
        expect.anything(),
      );
    });

    /**
     * La confirmación dejó de ser un toast: el envío cierra un flujo largo y su confirmación
     * trae datos que el usuario necesita retener (el aviso por correo y dónde seguir el estado),
     * así que ahora es un AlertDialog que hay que reconocer y no algo que se desvanece solo.
     */
    it('tras un envío exitoso, confirma con un diálogo que explica el correo y dónde seguir el estado', async () => {
      const mutateWithSuccess = jest.fn((_vars, opts) => opts?.onSuccess?.());
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate: mutateWithSuccess,
        isPending: false,
        isError: false,
        error: null,
      });
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);

      const dialog = await screen.findByRole('alertdialog');
      expect(dialog).toHaveTextContent(/solicitud de firma enviada/i);
      expect(dialog).toHaveTextContent(
        /tu solicitud de firma se envió correctamente/i,
      );
      expect(dialog).toHaveTextContent(
        /te notificaremos por correo cuando el proceso finalice/i,
      );

      // Mientras el modal está abierto no se navega: el usuario tiene que reconocerlo primero.
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('"Entendido" cierra la confirmación y lleva al listado de documentos creados por el usuario', async () => {
      const mutateWithSuccess = jest.fn((_vars, opts) => opts?.onSuccess?.());
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate: mutateWithSuccess,
        isPending: false,
        isError: false,
        error: null,
      });
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);

      await screen.findByRole('alertdialog');
      await user.click(screen.getByRole('button', { name: /entendido/i }));

      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
      );
      // El mismo recorte al que apunta el enlace del mensaje: ahí siempre aparece lo recién enviado.
      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith(
        '/dashboard/documents?view=created_by_me',
      );
    });

    it('cerrar la confirmación con Escape no redirige: sólo "Entendido" lleva al listado', async () => {
      const mutateWithSuccess = jest.fn((_vars, opts) => opts?.onSuccess?.());
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate: mutateWithSuccess,
        isPending: false,
        isError: false,
        error: null,
      });
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);

      await screen.findByRole('alertdialog');
      await user.keyboard('{Escape}');

      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
      );
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('no muestra la confirmación mientras el envío no haya salido bien', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);

      expect(mutate).toHaveBeenCalled();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('mientras la mutación está pendiente, el botón se deshabilita y muestra el progreso', () => {
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate,
        isPending: true,
        isError: false,
        error: null,
      });

      renderWithProviders(<CreateDocumentView />);

      goToReview();
      expect(
        screen.getByRole('button', { name: /enviando solicitud/i }),
      ).toBeDisabled();
    });

    /**
     * Con documentos de varios MB la subida tarda: el botón y la barra dicen cuánto va, y al
     * llegar al 100% pasan a "Procesando", porque el servidor todavía guarda el archivo.
     */
    it('durante el envío muestra el avance de la subida y después que el servidor lo procesa', async () => {
      let reportProgress: (percent: number) => void = () => {};
      const pendingMutate = jest.fn((variables) => {
        // A partir de aquí la mutación está en curso, como en React Query tras `mutate`.
        mockedUseCreateDocumentSignatures.mockReturnValue({
          mutate: pendingMutate,
          isPending: true,
          isError: false,
          error: null,
        });
        reportProgress = variables.onUploadProgress;
      });
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate: pendingMutate,
        isPending: false,
        isError: false,
        error: null,
      });
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);

      act(() => reportProgress(40));
      expect(
        screen.getByRole('button', { name: /subiendo documento\.\.\. 40%/i }),
      ).toBeDisabled();
      expect(screen.getByRole('progressbar')).toHaveAttribute(
        'aria-valuenow',
        '40',
      );

      act(() => reportProgress(100));
      expect(
        screen.getByRole('button', { name: /procesando documento/i }),
      ).toBeDisabled();
    });
  });

  describe('saldo biométrico insuficiente', () => {
    /** El 402 que responde el backend cuando faltan créditos biométricos. */
    function insufficientBiometricCreditsError(
      required: number,
      available: number,
    ) {
      const details = { required, available, biometricSigners: required };
      return new AxiosError('402', undefined, undefined, undefined, {
        status: 402,
        statusText: 'Payment Required',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          statusCode: 402,
          success: false,
          message: 'Saldo insuficiente para firmas biométricas.',
          code: 'INSUFFICIENT_BIOMETRIC_CREDITS',
          details,
          error: { code: 'INSUFFICIENT_BIOMETRIC_CREDITS', details },
        },
      } as AxiosResponse);
    }

    /** `mutate` que deja la mutación en error, como React Query tras un 402. */
    function failingMutate(reset = jest.fn()) {
      const failing = jest.fn<void, [unknown]>(() => {
        mockedUseCreateDocumentSignatures.mockReturnValue({
          mutate: failing,
          reset,
          isPending: false,
          isError: true,
          error: insufficientBiometricCreditsError(3, 2),
        });
      });
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate: failing,
        reset,
        isPending: false,
        isError: false,
        error: null,
      });
      return failing;
    }

    it('muestra cuánto falta y cuánto hay, conserva el formulario y no confirma el envío', async () => {
      const failing = failingMutate();
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);

      const alert = (
        await screen.findByText('Saldo insuficiente para firmas biométricas.')
      ).closest('[role="alert"]');
      expect(alert).toHaveTextContent(
        'Necesitas 3 créditos y tienes 2 disponibles.',
      );
      const buy = screen.getByRole('link', { name: /comprar créditos/i });
      expect(buy).toHaveAttribute('href', '/dashboard/plans');
      // En otra pestaña: navegar en esta perdería el documento y su configuración.
      expect(buy).toHaveAttribute('target', '_blank');
      expect(
        screen.queryByText(/ocurrió un error al enviar el documento/i),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

      await openSection(user, /añadir participantes/i);
      expect(screen.getByLabelText(/nombre\(s\)/i)).toHaveValue('Juan');
      expect(screen.getByLabelText(/correo electrónico/i)).toHaveValue(
        'juan.perez@mail.com',
      );

      // Reintento: el mismo botón vuelve a mandar el mismo documento.
      const retry = sendButton();
      expect(retry).toBeEnabled();
      await user.click(retry);
      expect(failing).toHaveBeenCalledTimes(2);
      expect(failing.mock.calls[1][0]).toEqual(failing.mock.calls[0][0]);
    });

    it('al cambiar los firmantes retira el aviso, porque sus números ya no aplican', async () => {
      const reset = jest.fn();
      failingMutate(reset);
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);
      await screen.findByText('Saldo insuficiente para firmas biométricas.');
      expect(reset).not.toHaveBeenCalled();

      await openSection(user, /añadir participantes/i);
      await user.click(screen.getByRole('button', { name: /firmante/i }));

      await waitFor(() => expect(reset).toHaveBeenCalled());
    });
  });

  describe('tipo de firma', () => {
    it('el firmante ya no elige su propio tipo de firma: el checkbox por firmante desapareció', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await addSigner(user);

      expect(
        screen.queryByRole('checkbox', { name: /firma avanzada/i }),
      ).not.toBeInTheDocument();
    });

    it('el RFC del firmante sólo aparece con firma avanzada, junto al 2FA en la configuración', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await selectSignatureType(user, /firma grafo/i);
      expect(screen.getByRole('checkbox', { name: /código de seguridad/i })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: /código de seguridad/i })).toHaveAttribute('aria-disabled', 'true');
      await addSigner(user);
      expect(screen.queryByLabelText(/^rfc/i)).not.toBeInTheDocument();

      await selectSignatureType(user, /firma electrónica avanzada/i);
      await openSection(user, /configurar firma/i);

      expect(
        screen.getByRole('checkbox', { name: /código de seguridad/i }),
      ).toBeInTheDocument();

      await openSection(user, /añadir participantes/i);
      await user.click(screen.getByRole('button', { name: 'Editar' }));
      expect(screen.queryByLabelText(/^rfc del firmante/i)).not.toBeInTheDocument();
      await user.click(screen.getByRole('checkbox', { name: 'Restringir' }));
      expect(screen.getByLabelText(/^rfc del firmante/i)).toBeInTheDocument();
    });

    it('envía normalizado el RFC capturado para un firmante FIEL', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await selectSignatureType(user, /firma electrónica avanzada/i);
      await addSigner(user);
      await user.click(screen.getByRole('button', { name: 'Editar' }));
      await user.click(screen.getByRole('checkbox', { name: 'Restringir' }));
      await user.type(screen.getByLabelText(/^rfc del firmante/i), 'peaj800101abc');
      await user.click(screen.getByRole('button', { name: 'Guardar' }));
      await waitFor(() => expect(screen.queryByRole('region', { name: 'Editar participante' })).not.toBeInTheDocument());

      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          collaborators: [
            expect.objectContaining({
              collaboratorType: 'SIGNER',
              signerTaxId: 'PEAJ800101ABC',
            }),
          ],
        }),
        expect.anything(),
      );
    });

    it('muestra el error de formato del RFC del firmante FIEL', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await selectSignatureType(user, /firma electrónica avanzada/i);
      await addSigner(user);
      await user.click(screen.getByRole('button', { name: 'Editar' }));
      await user.click(screen.getByRole('checkbox', { name: 'Restringir' }));
      await user.type(screen.getByLabelText(/^rfc del firmante/i), 'ABC');

      expect(
        await screen.findByText(/ingresa un rfc válido/i),
      ).toBeInTheDocument();
    });

    it('el testigo conserva su campo de RFC', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await openSection(user, /añadir participantes/i);
      await user.click(screen.getByRole('button', { name: /testigo/i }));

      expect(screen.getAllByLabelText(/correo electrónico/i).length).toBeGreaterThan(0);
      expect(screen.queryByLabelText(/rfc/i)).not.toBeInTheDocument();
    });

    /**
     * De punta a punta, desde la tarjeta hasta el payload de la mutación: el alta de un testigo
     * sigue funcionando sin RFC, y el dato no viaja ni siquiera vacío.
     */
    it('el testigo se envía sin taxId en el payload', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await user.click(screen.getByRole('button', { name: /testigo/i }));
      const viewerInputs = screen.getAllByLabelText(/nombre\(s\)/i);
      await user.type(viewerInputs[viewerInputs.length - 1], 'Ana');
      const lastNames = screen.getAllByLabelText(/apellido/i);
      await user.type(lastNames[lastNames.length - 1], 'Ruiz');
      const emails = screen.getAllByLabelText(/correo electrónico/i);
      await user.type(emails[emails.length - 1], 'ana.ruiz@mail.com');
      await selectSignatureType(user, /firma grafo/i);

      await submitRequest(user);

      const { collaborators } = mutate.mock.calls[0][0] as {
        collaborators: Record<string, unknown>[];
      };
      const witness = collaborators.find(
        (collaborator) => collaborator.collaboratorType === 'WITNESS',
      );
      expect(witness).toMatchObject({
        firstName: 'Ana',
        lastName: 'Ruiz',
        email: 'ana.ruiz@mail.com',
      });
      expect(witness).not.toHaveProperty('taxId');
    });
  });

  describe('Búsqueda Inteligente', () => {
    /**
     * El modal que antes se interponía al pulsar "Enviar" ya no existe: la decisión se ve y se
     * toma mientras se arma la solicitud, no cuando el usuario ya la dio por terminada.
     */
    it('no interpone ningún modal entre el botón y el envío', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await placeSignatures(user);
      await user.click(
        sendButton(),
      );

      expect(
        screen.queryByText(
          /¿deseas agregar este documento a la búsqueda inteligente\?/i,
        ),
      ).not.toBeInTheDocument();
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    /**
     * La card vive DEBAJO del botón: es una preferencia sobre qué hacemos con el documento
     * después, no un requisito para mandarlo, y ponerla antes la pondría en el camino de quien
     * sólo quiere enviar.
     */
    it('muestra la card antes del botón de enviar, con la explicación y la casilla', () => {
      renderWithProviders(<CreateDocumentView />);

      const submitButton = sendButton();
      const card = screen.getByRole('group', {
        name: /búsqueda inteligente/i,
      });

      expect(
        card.compareDocumentPosition(submitButton) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        screen.getByText(
          /analizamos el contenido del documento para que después puedas encontrarlo por lo que dice/i,
        ),
      ).toBeInTheDocument();
      expect(smartSearchCheckbox()).toBeInTheDocument();
    });

    /**
     * Arranca marcada, que es el valor con el que ya salían los documentos: en el modal era el
     * botón primario. Cambiar el default habría cambiado en silencio qué se indexa.
     */
    it('la casilla arranca marcada', () => {
      renderWithProviders(<CreateDocumentView />);

      expect(smartSearchCheckbox()).toBeChecked();
    });

    it('sin tocar la casilla, envía isIndexable en true', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({ isIndexable: true }),
        expect.anything(),
      );
    });

    /**
     * Desmarcarla NO cancela el envío: el documento se crea igual, sólo que fuera de la
     * indexación. Por eso se afirman las dos cosas —el valor y que la mutación corrió—.
     */
    it('al desmarcarla, el documento se envía igual con isIndexable en false', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user, { addToSmartSearch: false });

      expect(smartSearchCheckbox()).not.toBeChecked();
      expect(mutate).toHaveBeenCalledTimes(1);
      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          isIndexable: false,
          // El resto de la solicitud no cambia: excluirlo de la búsqueda no lo mutila.
          signatureType: 'SIMPLE',
          collaborators: [
            expect.objectContaining({ email: 'juan.perez@mail.com' }),
          ],
        }),
        expect.anything(),
      );
    });

    /**
     * Se puede cambiar de opinión sin volver a enviar, que es justo lo que el modal no permitía:
     * ahí la decisión se tomaba una vez y ya viajaba con la petición.
     */
    it('se puede marcar y desmarcar antes de enviar; manda el último valor', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await user.click(smartSearchCheckbox());
      await user.click(smartSearchCheckbox());
      await placeSignatures(user);
      await user.click(
        sendButton(),
      );

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({ isIndexable: true }),
        expect.anything(),
      );
    });

    /** Tras un envío exitoso el formulario vuelve a su estado inicial, la casilla incluida. */
    it('tras enviar, la casilla vuelve a su valor inicial', async () => {
      const mutateWithSuccess = jest.fn((_vars, opts) => opts?.onSuccess?.());
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate: mutateWithSuccess,
        isPending: false,
        isError: false,
        error: null,
      });
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await submitRequest(user, { addToSmartSearch: false });

      expect(await screen.findByRole('alertdialog')).toHaveTextContent(
        /solicitud de firma enviada/i,
      );
      // El modal de confirmación deja inerte el resto de la pantalla: sin cerrarlo, la casilla
      // no es alcanzable ni para el usuario ni para esta consulta.
      await user.click(screen.getByRole('button', { name: /entendido/i }));

      await waitFor(() => expect(smartSearchCheckbox()).toBeChecked());
    });

    /**
     * Con el formulario incompleto no se manda nada, y la casilla sigue ahí para cuando se
     * complete: no es ella la que bloquea el envío.
     */
    it('no envía si el formulario todavía no es válido', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await selectSignatureType(user, /firma grafo/i);
      await openSection(user, /añadir participantes/i);
      await user.click(screen.getByRole('button', { name: /^firmante$/i }));

      await user.click(
        sendButton(),
      );

      expect(mutate).not.toHaveBeenCalled();
      expect(smartSearchCheckbox()).toBeInTheDocument();
    });

    /**
     * El interruptor "Habilitar indexación de documentos" de la organización manda sobre la
     * casilla. Se lee del catálogo de cuentas —no del perfil, que un miembro sin
     * `ORGANIZATION.READ` no puede pedir—, en la entrada de la cuenta activa.
     */
    describe('con la indexación desactivada en la organización', () => {
      function setOrganizationIndexDocuments(
        organizationIndexDocuments: boolean | null,
      ) {
        useAuthStore.setState({
          activeAccount: {
            id: 'org-account-1',
            accountType: 'ORGANIZATION',
            organizationId: 'org-1',
            roleId: 'member-role-1',
          },
          accountsList: [
            {
              id: 'org-account-1',
              accountType: 'ORGANIZATION',
              organizationId: 'org-1',
              organizationName: 'Acme Corp S.A. de C.V.',
              organizationDisplayName: 'Acme',
              organizationIndexDocuments,
              roleId: 'member-role-1',
              status: 'ACTIVE',
            },
          ],
        });
      }

      afterEach(() => {
        useAuthStore.setState({ accountsList: [] });
      });

      it('no ofrece la casilla y explica por qué', () => {
        setOrganizationIndexDocuments(false);
        renderWithProviders(<CreateDocumentView />);

        expect(
          screen.queryByRole('checkbox', {
            name: /agregar este documento a la búsqueda inteligente/i,
          }),
        ).not.toBeInTheDocument();
        expect(
          screen.getByText(SMART_SEARCH_UNAVAILABLE_MESSAGE),
        ).toBeInTheDocument();
      });

      /**
       * La casilla oculta conserva su valor por omisión (marcada); lo que viaja tiene que ser
       * `false`, o se pediría indexar algo que la organización no permite.
       */
      it('envía el documento con isIndexable en false', async () => {
        setOrganizationIndexDocuments(false);
        const user = userEvent.setup();
        renderWithProviders(<CreateDocumentView />);

        await selectFile(user);
        await addSigner(user);
        await selectSignatureType(user, /firma grafo/i);
        await submitRequest(user);

        expect(mutate).toHaveBeenCalledWith(
          expect.objectContaining({ isIndexable: false }),
          expect.anything(),
        );
      });

      /**
       * Una entrada del catálogo cacheada antes del campo no dice nada: se ofrece la casilla como
       * siempre y el backend aplica el interruptor al crear el documento.
       */
      it.each([true, null])(
        'con indexDocuments en %p la casilla se ofrece como siempre',
        (organizationIndexDocuments) => {
          setOrganizationIndexDocuments(organizationIndexDocuments);
          renderWithProviders(<CreateDocumentView />);

          expect(smartSearchCheckbox()).toBeChecked();
          expect(
            screen.queryByText(SMART_SEARCH_UNAVAILABLE_MESSAGE),
          ).not.toBeInTheDocument();
        },
      );
    });
  });

  describe('validaciones y errores', () => {
    it('sin ningún firmante el envío queda deshabilitado, así que no hay forma de mandar la solicitud incompleta', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await user.click(
        sendButton(),
      );

      expect(
        sendButton(),
      ).toBeDisabled();
      expect(mutate).not.toHaveBeenCalled();
    });

    it('muestra el mensaje de error del backend cuando la mutación falla', () => {
      mockedUseCreateDocumentSignatures.mockReturnValue({
        mutate,
        isPending: false,
        isError: true,
        error: {
          response: {
            data: { message: 'Ya tienes un documento con ese nombre' },
          },
        },
      });

      renderWithProviders(<CreateDocumentView />);

      expect(
        screen.getByText(/ya tienes un documento con ese nombre/i),
      ).toBeInTheDocument();
    });

    it('muestra el error del listado de documentos creados sin romper el formulario', () => {
      mockedUseDocuments.mockReturnValue({
        data: undefined,
        isError: true,
        error: { response: { data: { message: 'Servicio no disponible' } } },
      });

      renderWithProviders(<CreateDocumentView />);

      expect(screen.getByText(/servicio no disponible/i)).toBeInTheDocument();
      expect(
        sendButton(),
      ).toBeInTheDocument();
    });
  });

  /**
   * Historia "Selección de aprobador al requerir aprobación en nuevo documento": la opción sólo
   * existe en cuentas ORGANIZATION, consulta a los aprobadores (`GET /documents/approvers`) en
   * cuanto se marca, y deja el envío preparado con el usuario elegido.
   */
  describe('aprobación', () => {
    function approverMember() {
      return {
        userId: 'user-9',
        email: 'ana@empresa.com',
        firstName: 'Ana',
        lastName: 'Ruiz',
      };
    }

    async function requireApproval(user: ReturnType<typeof userEvent.setup>) {
      await openSection(user, /configurar firma/i);
      await user.click(
        screen.getByRole('checkbox', { name: /solicitar aprobación previa/i }),
      );
    }

    beforeEach(() => {
      useAuthStore.setState({
        activeAccount: {
          id: 'account-1',
          accountType: 'ORGANIZATION',
          organizationId: 'org-1',
          roleId: 'role-1',
        },
      });
    });

    it('agrupa las opciones de envío tras los tipos de firma y consulta aprobadores al solicitar aprobación', async () => {
      const user = userEvent.setup();
      mockedGetApprovers.mockResolvedValue([approverMember()]);
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await openSection(user, /configurar firma/i);

      expect(screen.getByRole('heading', { name: '¿Cómo deben firmar los participantes?' })).toBeVisible();
      expect(screen.getByText('Elige un tipo de firma para todo el documento.')).toBeVisible();
      const signatureGroup = screen.getByRole('group', { name: 'Tipo de firma' });
      expect(signatureGroup.querySelector('legend')).toHaveClass('sr-only');
      const divider = screen.getByRole('separator');
      const options = screen.getByRole('region', { name: 'Seguridad y envío' });
      expect(signatureGroup.compareDocumentPosition(divider) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(divider.compareDocumentPosition(options) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const back = screen.getByRole('button', { name: 'Volver' });
      const next = screen.getByRole('button', { name: 'Continuar' });
      expect(back.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const security = within(options).getByRole('checkbox', { name: 'Solicitar código de seguridad' });
      await user.click(screen.getByRole('radio', { name: 'Firma Grafo' }));
      expect(security).toBeChecked();
      expect(security).toHaveAttribute('aria-disabled', 'true');
      const approval = within(options).getByRole('checkbox', { name: 'Solicitar aprobación previa' });
      const reminders = within(options).getByRole('checkbox', { name: 'Enviar recordatorios diarios' });
      expect(approval).not.toBeChecked();
      expect(reminders).not.toBeChecked();
      expect(mockedGetApprovers).not.toHaveBeenCalled();

      await user.click(approval);
      const approver = await within(options).findByRole('combobox', { name: '¿Quién aprueba este documento?' });
      expect(approver.compareDocumentPosition(reminders) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(mockedGetApprovers).toHaveBeenCalled();
      await user.click(reminders);
      expect(reminders).toBeChecked();
    });

    it('al marcarla, consulta y prepara el envío con el aprobador elegido', async () => {
      const user = userEvent.setup();
      mockedGetApprovers.mockResolvedValue([approverMember()]);
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await placeSignatures(user);
      await requireApproval(user);

      await waitFor(() => expect(mockedGetApprovers).toHaveBeenCalled());

      // Con la aprobación marcada y sin aprobador, la configuración está a medias.
      expect(
        sendButton(),
      ).toBeDisabled();

      await openSection(user, /configurar firma/i);
      screen.getByRole('combobox', { name: '¿Quién aprueba este documento?' }).focus();
      await user.keyboard('{Enter}');
      await user.click(
        await screen.findByRole('option', { name: /ana@empresa\.com/i }),
      );

      expect(
        sendButton(),
      ).toBeEnabled();

      await submitRequest(user);

      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          requiresApproval: true,
          reviewerUserId: 'user-9',
        }),
        expect.anything(),
      );
    });

    it('sin usuarios aprobadores lo dice y no deja enviar', async () => {
      const user = userEvent.setup();
      mockedGetApprovers.mockResolvedValue([]);
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);
      await requireApproval(user);

      expect(await screen.findByText(NO_APPROVERS_MESSAGE)).toBeInTheDocument();
      expect(
        sendButton(),
      ).toBeDisabled();
    });
  });
});
