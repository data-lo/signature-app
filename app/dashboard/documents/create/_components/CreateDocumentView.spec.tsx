import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { act } from '@testing-library/react';
import { renderWithProviders, screen, waitFor } from '@/test-utils';
import CreateDocumentView from './CreateDocumentView';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useDocuments } from '../../_hooks/useDocuments';
import { useCreateDocumentSignatures } from '../_hooks/useCreateDocumentSignatures';
import { useDocumentsCount } from '@/app/_components/DocumentsCountContext';
import { getDocumentApproversRequest } from '../_requests';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { MISSING_FILE_MESSAGE } from '../_section-rules';
import { NO_APPROVERS_MESSAGE } from './ApproverUserField';
import { SMART_SEARCH_UNAVAILABLE_MESSAGE } from './SmartSearchCard';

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
/**
 * El panel real arrastra firmas sobre un PDF renderizado (react-pdf + dnd-kit), que jsdom no
 * puede dibujar. Se reemplaza por un botón que hace lo mismo que soltar una firma: escribe una
 * posición en `collaborators.{i}.signatures` de cada firmante que todavía no tenga ninguna. Desde
 * la historia "Hacer obligatorias las coordenadas de posición de firma" sin ese paso no se puede
 * enviar.
 */
jest.mock('./SignaturePlacementField', () => ({
  __esModule: true,
  default: ({
    getValues,
    setValue,
  }: {
    getValues: (name: 'collaborators') => Array<{
      collaboratorType: string;
      signatures?: unknown[];
    }>;
    setValue: (name: string, value: unknown) => void;
  }) => (
    <>
      <div>Panel de ubicación de firmas</div>
      <button
        type="button"
        onClick={() =>
          getValues('collaborators').forEach((collaborator, index) => {
            if (
              collaborator.collaboratorType === 'SIGNER' &&
              collaborator.signatures?.length === 0
            ) {
              setValue(`collaborators.${index}.signatures`, [
                {
                  id: `sig-${index}`,
                  page: 1,
                  xRatio: 0.1,
                  yRatio: 0.1 + index * 0.1,
                  widthRatio: 0.2,
                  heightRatio: 0.08,
                },
              ]);
            }
          })
        }
      >
        Colocar firmas de prueba
      </button>
    </>
  ),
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
  const sectionTrigger = screen.getByRole('button', { name });
  if (sectionTrigger.getAttribute('aria-expanded') === 'false') {
    await user.click(sectionTrigger);
  }
}

async function addSigner(user: ReturnType<typeof userEvent.setup>) {
  await openSection(user, /añadir participantes/i);
  await user.click(screen.getByRole('button', { name: /firmante/i }));
  await user.type(screen.getByLabelText(/nombre\(s\)/i), 'Juan');
  await user.type(screen.getByLabelText(/apellido/i), 'Pérez');
  await user.type(screen.getByLabelText(/^email/i), 'juan.perez@mail.com');
}

/**
 * jsdom no dispara los PointerEvent que @base-ui/react usa para abrir el Select con click; el
 * teclado (Enter abre, click en la opción cierra y selecciona) sí dispara los mismos handlers
 * (mismo camino que usa `InviteMemberModal.spec.tsx`).
 */
async function selectSignatureType(
  user: ReturnType<typeof userEvent.setup>,
  optionName: RegExp,
) {
  await openSection(user, /configurar firma/i);
  screen.getByRole('combobox', { name: /tipo de firma/i }).focus();
  await user.keyboard('{Enter}');
  await user.click(screen.getByRole('option', { name: optionName }));
}

/** Coloca la firma de cada firmante que todavía no la tenga (ver el mock del panel). */
function placeSignatures(user: ReturnType<typeof userEvent.setup>) {
  return user.click(
    screen.getByRole('button', { name: /colocar firmas de prueba/i }),
  );
}

/** La casilla de la card de Búsqueda Inteligente, que acompaña al botón de enviar. */
function smartSearchCheckbox() {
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
    screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('checkbox', { name: /incluirme como firmante/i }),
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

  /**
   * Historia "Solicitud de firma con acordeones independientes y resumen fijo": las tres
   * secciones se abren y editan en cualquier momento (ninguna se bloquea por el estado de las
   * otras), el encabezado resume lo que contiene cuando está contraído, y el resumen + el botón
   * viven fijos debajo.
   */
  describe('acordeones', () => {
    function trigger(name: RegExp) {
      return screen.getByRole('button', { name });
    }

    it('arranca solo con cargar documento abierto y al abrir otro cierra el anterior', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      expect(
        screen.getByRole('button', { name: /seleccionar archivo de prueba/i }),
      ).toBeVisible();
      expect(
        screen.queryByRole('combobox', { name: /tipo de firma/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /^firmante$/i }),
      ).not.toBeInTheDocument();

      // Contraída, la sección deja de ser alcanzable (el panel queda `hidden`, no solo atenuado).
      await user.click(trigger(/cargar documento/i));
      expect(
        screen.queryByRole('button', {
          name: /seleccionar archivo de prueba/i,
        }),
      ).not.toBeInTheDocument();
      await user.click(trigger(/cargar documento/i));
      expect(
        screen.getByRole('button', { name: /seleccionar archivo de prueba/i }),
      ).toBeVisible();

      await user.click(trigger(/configurar firma/i));
      expect(
        screen.queryByRole('button', {
          name: /seleccionar archivo de prueba/i,
        }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: /tipo de firma/i }),
      ).toBeVisible();

      await user.click(trigger(/añadir participantes/i));
      expect(
        screen.queryByRole('combobox', { name: /tipo de firma/i }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^firmante$/i })).toBeVisible();
    });

    /**
     * El interruptor gobierna las manijas de arrastre y la numeración de la lista de
     * participantes, así que vive en ese acordeón: desde configuración el usuario activaba algo
     * cuyo efecto estaba en otro paso y no podía ver.
     */
    it('"Requiere firmas en orden" está en participantes, no en configurar firma', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await user.click(trigger(/configurar firma/i));
      expect(
        screen.queryByRole('switch', { name: /requiere firmas en orden/i }),
      ).not.toBeInTheDocument();

      await user.click(trigger(/añadir participantes/i));
      expect(
        screen.getByRole('switch', { name: /requiere firmas en orden/i }),
      ).toBeVisible();
    });

    it('ilumina en verde el círculo de cada sección cuando queda configurada', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      // Hasta que se elija una opción, la configuración no cuenta como completa.
      expect(
        trigger(/configurar firma/i).querySelector('[data-complete="true"]'),
      ).toBeNull();
      expect(
        trigger(/cargar documento/i).querySelector('[data-complete="true"]'),
      ).toBeNull();
      expect(
        trigger(/añadir participantes/i).querySelector(
          '[data-complete="true"]',
        ),
      ).toBeNull();

      await selectFile(user);
      await user.click(trigger(/añadir participantes/i));
      await addSigner(user);
      await selectSignatureType(user, /firma grafo/i);

      expect(
        trigger(/cargar documento/i).querySelector('[data-complete="true"]'),
      ).toHaveTextContent('1');
      expect(
        trigger(/añadir participantes/i).querySelector(
          '[data-complete="true"]',
        ),
      ).toHaveTextContent('3');
    });

    it('el encabezado contraído resume lo que contiene la sección', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await user.click(screen.getByRole('button', { name: /testigo/i }));
      await selectSignatureType(user, /firma grafo/i);

      // Cada encabezado muestra su resumen al abrir otro, porque solo un panel queda expandido.
      await user.click(trigger(/cargar documento/i));
      expect(trigger(/añadir participantes/i)).toHaveTextContent(
        '1 firmante · 1 testigo',
      );

      await user.click(trigger(/configurar firma/i));
      expect(trigger(/cargar documento/i)).toHaveTextContent('contrato.pdf');

      await user.click(trigger(/añadir participantes/i));
      expect(trigger(/configurar firma/i)).toHaveTextContent('Firma Grafo');
      /*
       * El panel recién abierto permanece disponible para continuar editando participantes.
       */
      expect(trigger(/añadir participantes/i)).toHaveTextContent(
        'Añadir participantes',
      );
    });

    it('el resumen fijo se actualiza al cambiar documento, configuración y participantes', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      const summary = screen.getByRole('region', {
        name: /resumen de la solicitud/i,
      });

      expect(summary).toHaveTextContent(/documento\s*Pendiente/i);
      expect(summary).toHaveTextContent(/páginas\s*Pendiente/i);
      expect(summary).toHaveTextContent(/firmantes\s*Pendiente/i);
      expect(summary).toHaveTextContent(/testigos\s*0 testigos/i);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma electrónica avanzada/i);

      expect(summary).toHaveTextContent('contrato.pdf');
      expect(summary).toHaveTextContent('1 firmante');
      expect(summary).toHaveTextContent('Firma Electrónica Avanzada (e.firma)');
    });

    it('el resumen y el botón siguen visibles aunque las tres secciones estén contraídas', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await user.click(trigger(/cargar documento/i));
      await user.click(trigger(/configurar firma/i));
      await user.click(trigger(/añadir participantes/i));

      expect(
        screen.getByRole('region', { name: /resumen de la solicitud/i }),
      ).toBeVisible();
      expect(
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
      ).toBeVisible();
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
      ).toBeDisabled();
      const positionAlert = screen.getByRole('alert');
      expect(positionAlert).toHaveTextContent('Falta ubicar la firma');
      expect(positionAlert).toHaveTextContent(
        'Es obligatorio seleccionar la ubicación de la firma de cada firmante en el documento antes de continuar. Falta: Juan Pérez.',
      );
      expect(mutate).not.toHaveBeenCalled();

      await placeSignatures(user);

      expect(
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
      ).toBeEnabled();
      expect(
        screen.queryByText(/es obligatorio seleccionar la ubicación/i),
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
                  xRatio: 0.1,
                  yRatio: 0.1,
                  widthRatio: 0.2,
                  heightRatio: 0.08,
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

      const trigger = screen.getByRole('combobox', { name: /tipo de firma/i });
      expect(trigger).toHaveTextContent('Firma Electrónica Avanzada (e.firma)');
      expect(trigger).not.toHaveTextContent('ADVANCED');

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
        screen.getByRole('checkbox', { name: /incluirme como firmante/i }),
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
      expect(screen.getByLabelText(/^email/i)).toHaveValue(
        'juan.perez@mail.com',
      );

      // Reintento: el mismo botón vuelve a mandar el mismo documento.
      const retry = screen.getByRole('button', {
        name: /enviar solicitud de firma/i,
      });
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

      await addSigner(user);
      // Con firma simple: sin RFC y sin control de 2FA (se fuerza a true de forma oculta).
      expect(screen.queryByLabelText(/^rfc/i)).not.toBeInTheDocument();
      expect(
        screen.queryByRole('checkbox', { name: /código de seguridad/i }),
      ).not.toBeInTheDocument();

      await selectSignatureType(user, /firma electrónica avanzada/i);
      await openSection(user, /configurar firma/i);

      expect(
        screen.getByRole('checkbox', { name: /código de seguridad/i }),
      ).toBeInTheDocument();

      await openSection(user, /añadir participantes/i);
      expect(screen.getByLabelText(/^rfc \(opcional\)/i)).toBeInTheDocument();
    });

    it('envía normalizado el RFC capturado para un firmante FIEL', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await selectFile(user);
      await addSigner(user);
      await selectSignatureType(user, /firma electrónica avanzada/i);
      await openSection(user, /añadir participantes/i);
      await user.type(
        screen.getByLabelText(/^rfc \(opcional\)/i),
        'peaj800101abc',
      );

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

      await addSigner(user);
      await selectSignatureType(user, /firma electrónica avanzada/i);
      await openSection(user, /añadir participantes/i);
      await user.type(screen.getByLabelText(/^rfc \(opcional\)/i), 'ABC');

      expect(
        await screen.findByText(/ingresa un rfc válido/i),
      ).toBeInTheDocument();
    });

    it('el testigo conserva su campo de RFC', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await openSection(user, /añadir participantes/i);
      await user.click(screen.getByRole('button', { name: /testigo/i }));

      expect(screen.getAllByLabelText(/^email/i).length).toBeGreaterThan(0);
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
      const emails = screen.getAllByLabelText(/^email/i);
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
    it('muestra la card debajo del botón de enviar, con la explicación y la casilla', () => {
      renderWithProviders(<CreateDocumentView />);

      const submitButton = screen.getByRole('button', {
        name: /enviar solicitud de firma/i,
      });
      const card = screen.getByRole('group', {
        name: /búsqueda inteligente/i,
      });

      expect(
        submitButton.compareDocumentPosition(card) &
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
      );

      expect(
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('checkbox', { name: /requiere aprobación/i }),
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

    it('sin marcar la opción no consulta a los aprobadores', async () => {
      const user = userEvent.setup();
      renderWithProviders(<CreateDocumentView />);

      await openSection(user, /configurar firma/i);

      expect(
        screen.getByRole('checkbox', { name: /requiere aprobación/i }),
      ).toBeInTheDocument();
      expect(mockedGetApprovers).not.toHaveBeenCalled();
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
      ).toBeDisabled();

      screen.getByRole('combobox', { name: /usuario aprobador/i }).focus();
      await user.keyboard('{Enter}');
      await user.click(
        await screen.findByRole('option', { name: /ana@empresa\.com/i }),
      );

      expect(
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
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
        screen.getByRole('button', { name: /enviar solicitud de firma/i }),
      ).toBeDisabled();
    });
  });
});
