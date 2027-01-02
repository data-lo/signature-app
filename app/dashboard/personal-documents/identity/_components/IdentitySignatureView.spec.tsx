import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import {
  IdentityCheckOutcome,
  IdentityVerificationStatus,
  SigningCredentialStatus,
} from '@/lib/enums/identity';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import {
  getCurrentIdentityVerificationRequest,
  startDiditVerificationRequest,
  type CurrentIdentityVerification,
  type IdentityVerificationAttempt,
} from '../_requests';
import { deleteSignatureFileRequest } from '../../_requests';
import IdentitySignatureView from './IdentitySignatureView';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, refresh: jest.fn() }) }));
jest.mock('../_requests');
jest.mock('../../_requests');
jest.mock('@/lib/hooks/useCurrentUser');

/**
 * FilePond monta un widget que jsdom no puede dibujar (mide nodos y usa APIs de arrastre). La
 * pantalla se prueba por su máquina de estados, no por el widget de subida: se sustituye por un
 * marcador para poder afirmar que el paso 2 quedó habilitado.
 */
jest.mock('../../_components/DocumentDropzone', () => ({
  __esModule: true,
  default: ({ label }: { label: string }) => <div>{label}</div>,
}));

const mockedGetCurrent = getCurrentIdentityVerificationRequest as jest.Mock;
const mockedStart = startDiditVerificationRequest as jest.Mock;
const mockedUseCurrentUser = useCurrentUser as jest.Mock;
const mockedDeleteSignature = deleteSignatureFileRequest as jest.Mock;

const HOSTED_URL = 'https://verify.didit.me/session/abc';

function givenStatus(
  status: SigningCredentialStatus,
  verification: CurrentIdentityVerification['verification'] = null,
): void {
  mockedGetCurrent.mockResolvedValue({
    verification,
    signingCredentialStatus: status,
    signingCredentialConfigured: status === SigningCredentialStatus.Configured,
    identityVerifiedAt:
      status === SigningCredentialStatus.SignaturePending ||
      status === SigningCredentialStatus.Configured
        ? '2026-08-20T10:00:00.000Z'
        : null,
    signatureRegistered: status === SigningCredentialStatus.Configured,
  } satisfies CurrentIdentityVerification);
}

function openSession(url: string | null): IdentityVerificationAttempt {
  return {
    id: 'attempt-1',
    provider: 'DIDIT',
    status: IdentityVerificationStatus.InProgress,
    url,
    failureReason: null,
    checks: null,
    startedAt: '2026-08-20T09:00:00.000Z',
    completedAt: null,
    expiresAt: null,
    createdAt: '2026-08-20T09:00:00.000Z',
  };
}

describe('IdentitySignatureView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.history.replaceState(null, '', '/');
    mockedUseCurrentUser.mockReturnValue({
      data: {
        signature: { id: 'sig-1', secureUrl: 'https://minio/firma.png' },
      },
    });
  });

  it('vuelve al documento cuando la firma ya está configurada', async () => {
    window.history.replaceState(null, '', '/dashboard/personal-documents/identity?returnTo=%2Fdashboard%2Fdocuments%2Fdoc-1');
    givenStatus(SigningCredentialStatus.Configured);
    renderWithProviders(<IdentitySignatureView />);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/dashboard/documents/doc-1'));
  });

  it('ignora rutas de retorno externas', async () => {
    window.history.replaceState(null, '', '/dashboard/personal-documents/identity?returnTo=https%3A%2F%2Fevil.test');
    givenStatus(SigningCredentialStatus.Configured);
    renderWithProviders(<IdentitySignatureView />);
    await screen.findByRole('list', { name: /progreso de identidad y firma/i });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('sin verificación: ofrece iniciarla e informa cuándo estará disponible la firma', async () => {
    givenStatus(SigningCredentialStatus.IdentityVerificationRequired);

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByRole('button', { name: /iniciar verificación/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/firma · bloqueada/i)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: /progreso de identidad y firma/i })).toHaveTextContent(/identidad pendiente.*firma bloqueada/i);
    expect(
      screen.getByText(
        /podrás registrar tu firma cuando se apruebe tu identidad/i,
      ),
    ).toBeInTheDocument();
  });

  it('inicia la verificación con una ruta de retorno relativa', async () => {
    givenStatus(SigningCredentialStatus.IdentityVerificationRequired);
    mockedStart.mockResolvedValue({ url: HOSTED_URL, reused: false });

    renderWithProviders(<IdentitySignatureView />);

    await userEvent.click(
      await screen.findByRole('button', { name: /iniciar verificación/i }),
    );

    await waitFor(() => expect(mockedStart).toHaveBeenCalledTimes(1));
    // Ruta relativa, nunca una URL absoluta: el backend rechaza cualquier otra cosa para no
    // convertirse en un redirect abierto.
    expect(mockedStart.mock.calls[0][0]).toMatch(/^\//);
  });

  it('conserva el documento de retorno al iniciar Didit', async () => {
    window.history.replaceState(null, '', '/dashboard/personal-documents/identity?returnTo=%2Fdashboard%2Fdocuments%2Fdoc-1');
    givenStatus(SigningCredentialStatus.IdentityVerificationRequired);
    mockedStart.mockResolvedValue({ url: HOSTED_URL, reused: false });
    renderWithProviders(<IdentitySignatureView />);
    await userEvent.click(await screen.findByRole('button', { name: /iniciar verificación/i }));
    await waitFor(() => expect(mockedStart).toHaveBeenCalledWith('/dashboard/personal-documents/identity?returnTo=%2Fdashboard%2Fdocuments%2Fdoc-1'));
  });

  it('sesión en curso: el QR es la única salida hacia Didit', async () => {
    givenStatus(
      SigningCredentialStatus.IdentityVerificationInProgress,
      openSession(HOSTED_URL),
    );

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByLabelText(/código qr para continuar/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/verificación de identidad con didit/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
    expect(
      screen.getByText(/escanea el código qr para iniciar el proceso/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /podrás registrar tu firma cuando se apruebe tu identidad/i,
      ),
    ).toBeInTheDocument();
  });

  /**
   * La URL hospedada sigue viajando en la respuesta porque es lo que el QR codifica, pero dejó
   * de ser algo que el usuario pueda abrir, copiar o leer en pantalla.
   */
  it('sesión en curso: ofrece el QR y el enlace para abrir la verificación aquí mismo', async () => {
    givenStatus(
      SigningCredentialStatus.IdentityVerificationInProgress,
      openSession(HOSTED_URL),
    );

    renderWithProviders(<IdentitySignatureView />);

    await screen.findByLabelText(/código qr para continuar/i);

    // Escanear el código de la propia pantalla con esa misma pantalla es imposible: quien ya está
    // en el dispositivo desde el que quiere verificarse necesita este enlace.
    expect(
      screen.getByRole('link', { name: /abrir verificación/i }),
    ).toHaveAttribute('href', HOSTED_URL);
    expect(
      screen.queryByRole('button', { name: /copiar enlace/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(HOSTED_URL)).not.toBeInTheDocument();
  });

  it('sesión en curso ya expirada: no deja un QR muerto en pantalla', async () => {
    givenStatus(
      SigningCredentialStatus.IdentityVerificationPending,
      openSession(null),
    );

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByRole('button', {
        name: /iniciar nueva verificación/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/código qr para continuar/i),
    ).not.toBeInTheDocument();
  });

  it('en revisión: informa la espera y no ofrece reintentar', async () => {
    givenStatus(SigningCredentialStatus.IdentityVerificationInReview);

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByText(/estamos revisando tu información/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /verificación|intentar/i }),
    ).not.toBeInTheDocument();
  });

  it('rechazo: muestra el motivo del proveedor y el CTA de reintento', async () => {
    givenStatus(SigningCredentialStatus.IdentityVerificationRetryRequired, {
      ...openSession(null),
      status: IdentityVerificationStatus.Declined,
      failureReason: 'El rostro no coincide con la identificación',
    });

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByText(/el rostro no coincide con la identificación/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /intentar nuevamente/i }),
    ).toBeInTheDocument();
  });

  it('intentos agotados: conserva la pantalla, sin ningún botón para reintentar', async () => {
    givenStatus(
      SigningCredentialStatus.IdentityVerificationMaxAttemptsExceeded,
    );

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByText(/agotaste tus intentos de verificación/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/soporte/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /verificación|intentar/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/firma · bloqueada/i)).toBeInTheDocument();
  });

  it('identidad aprobada: habilita el paso 2 y deja de bloquear la firma', async () => {
    givenStatus(SigningCredentialStatus.SignaturePending);

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByText(/^tu identidad ha sido verificada$/i),
    ).toBeInTheDocument();
    /**
     * El paso 2 ya no es una carga de archivo: la rúbrica se dibuja. Se ofrecen los dos caminos
     * —en esta pantalla o pasando al celular con un QR— y el selector de PNG dejó de existir.
     */
    expect(screen.getByRole('list', { name: /progreso de identidad y firma/i })).toHaveTextContent(/identidad completada.*firma pendiente/i);
    expect(screen.getByText(/registra tu firma/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /dibujar mi firma/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /dibujar en mi celular/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/selecciona el archivo/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/firma · bloqueada/i)).not.toBeInTheDocument();
  });

  it('credencial configurada: muestra la firma registrada con opción de eliminarla', async () => {
    givenStatus(SigningCredentialStatus.Configured);

    renderWithProviders(<IdentitySignatureView />);

    // La explicación de la pantalla se mudó a su encabezado (`PageHeader` en la página).
    expect(
      await screen.findByText('Tu firma ha sido agregada'),
    ).toBeInTheDocument();
    expect(screen.getByRole('list', { name: /progreso de identidad y firma/i })).toHaveTextContent(/identidad completada.*firma completada/i);
    expect(
      screen.getByRole('button', { name: /eliminar/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /abrir/i }),
    ).not.toBeInTheDocument();
  });

  /**
   * Historia "Eliminar opción «Dibujar nueva firma» cuando existe una firma cargada".
   *
   * Mientras haya rúbrica guardada, eliminarla es la única acción: para registrar otra hay que
   * borrar la actual primero. Es el mismo trato que ya recibían el INE y el resto de documentos
   * personales, cuyo selector de archivo desaparece en cuanto el documento existe.
   */
  describe('firma ya registrada', () => {
    it('no ofrece dibujar una firma nueva mientras haya una guardada', async () => {
      givenStatus(SigningCredentialStatus.Configured);

      renderWithProviders(<IdentitySignatureView />);

      expect(
        await screen.findByText('Tu firma ha sido agregada'),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /dibujar/i }),
      ).not.toBeInTheDocument();
      // Tampoco el «Conservar mi firma actual» que deshacía aquel reemplazo.
      expect(
        screen.queryByRole('button', { name: /conservar/i }),
      ).not.toBeInTheDocument();
    });

    it('la firma guardada se sigue mostrando junto a la única acción disponible', async () => {
      givenStatus(SigningCredentialStatus.Configured);

      renderWithProviders(<IdentitySignatureView />);

      expect(
        await screen.findByText('Tu firma ha sido agregada'),
      ).toBeInTheDocument();
      expect(screen.getByText(/documento guardado/i)).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /eliminar/i }),
      ).toBeInTheDocument();
    });

    /**
     * Al borrarla, la credencial vuelve a SIGNATURE_PENDING y la pantalla monta otra vez la
     * captura. No hay estado local que lo gobierne: manda el estado de la credencial, así que la
     * prueba lo recorre por donde de verdad ocurre —la consulta que se invalida al eliminar— y no
     * simulando el cambio a mano.
     */
    it('al eliminarla, vuelven las opciones para registrar una firma', async () => {
      givenStatus(SigningCredentialStatus.Configured);
      mockedDeleteSignature.mockImplementation(async () => {
        givenStatus(SigningCredentialStatus.SignaturePending);
      });

      renderWithProviders(<IdentitySignatureView />);

      await userEvent.click(
        await screen.findByRole('button', { name: /eliminar/i }),
      );
      // El diálogo de confirmación: la baja no ocurre de un solo clic. Mientras está abierto, el
      // resto de la pantalla queda `aria-hidden`, así que este `eliminar` es el suyo.
      await userEvent.click(
        await screen.findByRole('button', { name: /^eliminar$/i }),
      );

      // Que la baja ocurrió de verdad, y no que la pantalla cambió por otro motivo.
      await waitFor(() =>
        expect(mockedDeleteSignature).toHaveBeenCalledWith('sig-1'),
      );

      expect(
        await screen.findByRole('button', { name: /dibujar mi firma/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /dibujar en mi celular/i }),
      ).toBeInTheDocument();
    });
  });

  /**
   * Historia "Ocultar información de tipo de validación DIDI en Identidad y Firma": el desglose
   * de comprobaciones de Didit ya no se muestra, llegue o no en la respuesta. La fecha y la
   * verificación sí.
   */
  describe('detalle de la validación', () => {
    const CHECK_TEXTS = [
      /resultado de la validación de identidad/i,
      /lectura de la identificación/i,
      /comparación del rostro/i,
      /prueba de vida/i,
      /no superada/i,
      /no reportada/i,
      /no contamos con el detalle de las comprobaciones/i,
    ];

    it.each([
      [
        'con comprobaciones',
        {
          documentReading: IdentityCheckOutcome.Passed,
          faceMatch: IdentityCheckOutcome.Failed,
          liveness: null,
        },
      ],
      ['sin comprobaciones', null],
    ])(
      '%s: no muestra el tipo de validación y sí la fecha y la verificación',
      async (_name, checks) => {
        givenStatus(SigningCredentialStatus.SignaturePending, {
          ...openSession(null),
          id: 'verification-1',
          status: IdentityVerificationStatus.Approved,
          checks,
        });

        renderWithProviders(<IdentitySignatureView />);

        expect(await screen.findByText('Validada el')).toBeInTheDocument();
        expect(screen.getByText('verification-1')).toBeInTheDocument();
        for (const text of CHECK_TEXTS) {
          expect(screen.queryByText(text)).not.toBeInTheDocument();
        }
      },
    );
  });

  describe('sin aviso de credencial', () => {
    const WARNING =
      'Es necesario configurar tu identidad y firma para poder firmar con firma Simple.';

    it.each([
      SigningCredentialStatus.IdentityVerificationRequired,
      SigningCredentialStatus.IdentityVerificationPending,
      SigningCredentialStatus.IdentityVerificationInProgress,
      SigningCredentialStatus.IdentityVerificationInReview,
      SigningCredentialStatus.IdentityVerificationRetryRequired,
      SigningCredentialStatus.IdentityVerificationFailed,
      SigningCredentialStatus.IdentityVerificationMaxAttemptsExceeded,
      SigningCredentialStatus.SignaturePending,
      SigningCredentialStatus.Configured,
    ])('en %s no muestra un aviso redundante de credencial', (status) => {
      givenStatus(status);

      renderWithProviders(<IdentitySignatureView />);

      expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
    });
  });

  it('si el estado no carga, no inventa una pantalla: avisa y ofrece reintentar', async () => {
    mockedGetCurrent.mockRejectedValue(new Error('backend caído'));

    renderWithProviders(<IdentitySignatureView />);

    expect(
      await screen.findByText(/no se pudo cargar el estado de tu identidad/i),
    ).toBeInTheDocument();
  });
});
