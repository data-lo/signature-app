import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import toast from 'react-hot-toast';
import { act, renderWithProviders, screen, waitFor, within } from '@/test-utils';
import { useState } from 'react';
import DocumentViewSection from './DocumentViewSection';
import { SigningCredentialStatus } from '@/lib/enums/identity';
import { useDocumentDetail } from '../_hooks/useDocumentDetail';
import { useDocumentFileUrl } from '../../_hooks/useDocumentFileUrl';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import { usePublicDocument } from '@/app/(public)/public/documents/[id]/_hooks/usePublicDocument';
import { useSignDocument } from '../_hooks/useSignDocument';
import { useRejectDocument } from '../_hooks/useRejectDocument';
import { useRequestCancellation } from '../_hooks/useRequestCancellation';
import { useConfirmCancellation } from '../_hooks/useConfirmCancellation';
import { useRequestVerificationCode } from '../_hooks/useRequestVerificationCode';
import { useVerifyCode } from '../_hooks/useVerifyCode';
import {
  useBiometricSignature,
  useStartBiometricSignature,
} from '../_hooks/useBiometricSignature';
import { useBiometricIdentityCheck } from '../_hooks/useBiometricIdentityCheck';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { copyTextToClipboard } from '@/lib/clipboard';
import type { AuthUser } from '@/lib/store/types/auth-store.types';
import type { BiometricSignatureSession, DocumentDetail } from '../_requests';
import {
  BiometricSignatureStatus,
  DocumentStatus,
  ParticipantRole,
  ParticipantStatus,
  SignatureType,
} from '@/lib/enums/document';

/**
 * Botón «Cerrar» de la confirmación, distinto de la X del diálogo.
 *
 * La X lleva su nombre accesible en un texto oculto (`sr-only`), que también dice «Cerrar»
 * ahora que está traducido; el botón de acción lo muestra como texto visible.
 *
 * @param scope - `screen` o el resultado de `within(...)` donde buscar.
 * @returns El botón de acción «Cerrar».
 * @throws Si no hay un botón de acción «Cerrar» en `scope`.
 * @example
 * ```ts
 * await user.click(closeActionButton(within(dialog)));
 * ```
 */
function closeActionButton(
  scope: Pick<typeof screen, 'getAllByRole'>,
): HTMLElement {
  const button = scope
    .getAllByRole('button', { name: /^cerrar$/i })
    .find((candidate) => !candidate.querySelector('.sr-only'));
  if (!button) throw new Error('No se encontró el botón de acción «Cerrar»');
  return button;
}

/**
 * La pantalla navega a "Por firmar" al cerrar el acuse de la firma (ver
 * `handleSignatureReceiptClose`), así que necesita un router. `push` se inspecciona en las
 * pruebas del modal.
 */
const push = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

jest.mock('../_hooks/useDocumentDetail');
jest.mock('../../_hooks/useDocumentFileUrl');
jest.mock('../../_hooks/useDownloadDocument');
jest.mock('@/app/(public)/public/documents/[id]/_hooks/usePublicDocument');
jest.mock('../_hooks/useSignDocument');
jest.mock('../_hooks/useRejectDocument');
jest.mock('../_hooks/useRequestCancellation');
jest.mock('../_hooks/useConfirmCancellation');
jest.mock('../_hooks/useRequestVerificationCode');
jest.mock('../_hooks/useVerifyCode');
jest.mock('../_hooks/useBiometricSignature');
jest.mock('../_hooks/useBiometricIdentityCheck');
jest.mock('../../_components/PdfPreview', () => ({
  __esModule: true,
  default: ({ file }: { file: string }) => <div>PDF preview: {file}</div>,
}));
jest.mock('./EfirmaFilePicker', () => ({
  __esModule: true,
  default: ({
    extension,
    onFileSelected,
  }: {
    extension: string;
    fileLabel: string;
    onFileSelected: (file: File | null) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onFileSelected(
          new File(['contenido'], `archivo.${extension}`, {
            type: 'application/octet-stream',
          }),
        )
      }
    >
      {`Seleccionar archivo .${extension} de prueba`}
    </button>
  ),
}));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));
// El copiado real (Clipboard API y su respaldo con execCommand) se prueba en lib/clipboard.spec.ts;
// aquí solo interesa cómo reacciona la sección según haya copiado o no.
jest.mock('@/lib/clipboard');

const mockedCopyTextToClipboard = copyTextToClipboard as jest.Mock;
const mockedUseDocumentDetail = useDocumentDetail as jest.Mock;
const mockedUseDocumentFileUrl = useDocumentFileUrl as jest.Mock;
const mockedUseSignDocument = useSignDocument as jest.Mock;
const mockedUseRejectDocument = useRejectDocument as jest.Mock;
const mockedUseRequestCancellation = useRequestCancellation as jest.Mock;
const mockedUseConfirmCancellation = useConfirmCancellation as jest.Mock;
const mockedUseRequestVerificationCode =
  useRequestVerificationCode as jest.Mock;
const mockedUseVerifyCode = useVerifyCode as jest.Mock;
const mockedUsePublicDocument = usePublicDocument as jest.Mock;
const mockedUseDownloadDocument = useDownloadDocument as jest.Mock;
const mockedUseBiometricSignature = useBiometricSignature as jest.Mock;
const mockedUseStartBiometricSignature =
  useStartBiometricSignature as jest.Mock;
const mockedUseBiometricIdentityCheck = useBiometricIdentityCheck as jest.Mock;
const mockedToast = toast as unknown as jest.Mock & {
  error: jest.Mock;
  success: jest.Mock;
};

function baseDocument(overrides: Partial<DocumentDetail> = {}): DocumentDetail {
  return {
    id: 'doc-1',
    fileName: 'contrato.pdf',
    fileType: 'application/pdf',
    totalPages: 1,
    status: DocumentStatus.PendingSignature,
    creator: 'Creador Uno',
    // Distinto del secureUrl que devuelve el mock de useDocumentFileUrl a propósito: algunas
    // pruebas verifican que el visor use el del endpoint dedicado, no este (ver bug corregido).
    secureUrl: 'https://minio/stale-detail-url',
    expiresIn: 3600,
    participants: [],
    myRole: ParticipantRole.Signer,
    myStatus: ParticipantStatus.Pending,
    mySignatureType: null,
    canSign: false,
    canReject: false,
    canRequestCancellation: false,
    canConfirmCancellation: false,
    requiresVerification: false,
    verificationConfirmed: false,
    ...overrides,
  };
}

function buildUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'user-1',
    email: 'juan@empresa.com',
    identificationNumber: 'PELJ850101HDFRNN08',
    name: 'Juan',
    lastName: 'Pérez',
    signingCredentialStatus:
      SigningCredentialStatus.IdentityVerificationRequired,
    personalConfigured: false,
    ...overrides,
  };
}

const DEFAULT_COORDS = {
  latitude: 19.4326,
  longitude: -99.1332,
  accuracy: 15,
};

function mockGeolocationSuccess(coords = DEFAULT_COORDS) {
  Object.defineProperty(global.navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: jest.fn((success: PositionCallback) =>
        success({ coords } as GeolocationPosition),
      ),
    },
  });
}

function mockGeolocationError(code: 1 | 2 | 3) {
  Object.defineProperty(global.navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: jest.fn(
        (_success: PositionCallback, error: PositionErrorCallback) =>
          error({
            code,
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          } as GeolocationPositionError),
      ),
    },
  });
}

function mockGeolocationUnsupported() {
  Object.defineProperty(global.navigator, 'geolocation', {
    configurable: true,
    value: undefined,
  });
}

describe('DocumentViewSection', () => {
  const signMutate = jest.fn();
  const rejectMutate = jest.fn();
  const requestCancellationMutate = jest.fn();
  const confirmCancellationMutate = jest.fn();

  beforeEach(() => {
    mockedUsePublicDocument.mockClear();
    mockedUsePublicDocument.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    mockedUseDownloadDocument.mockReturnValue({ mutate: jest.fn(), isPending: false });
    push.mockReset();
    signMutate.mockReset();
    rejectMutate.mockReset();
    requestCancellationMutate.mockReset();
    confirmCancellationMutate.mockReset();
    mockedToast.mockClear();
    mockedToast.error.mockClear();
    mockedToast.success.mockClear();
    mockedCopyTextToClipboard.mockReset().mockResolvedValue(true);
    mockGeolocationSuccess();
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus: SigningCredentialStatus.Configured,
      }),
    });

    mockedUseSignDocument.mockReturnValue({
      mutate: signMutate,
      isPending: false,
    });
    mockedUseRejectDocument.mockReturnValue({
      mutate: rejectMutate,
      isPending: false,
    });
    mockedUseRequestCancellation.mockReturnValue({
      mutate: requestCancellationMutate,
      isPending: false,
    });
    mockedUseConfirmCancellation.mockReturnValue({
      mutate: confirmCancellationMutate,
      isPending: false,
    });
    mockedUseRequestVerificationCode.mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
    mockedUseVerifyCode.mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
    mockedUseBiometricSignature.mockReturnValue({
      data: null,
      isLoading: false,
    });
    mockedUseStartBiometricSignature.mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
    mockedUseDocumentFileUrl.mockReturnValue({
      data: {
        fileId: 'obj-1',
        secureUrl: 'https://minio/file',
        expiresIn: 86400,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: jest.fn(),
    });
  });

  it('muestra el botón de firmar cuando es el turno del usuario', async () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    await user.click(
      screen.getByRole('button', { name: /continuar a firmar/i }),
    );

    await waitFor(() => expect(signMutate).toHaveBeenCalled());
  });

  it('muestra un aviso explicando por qué se solicita la ubicación antes de firmar', () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(screen.getByText(/solicitaremos tu ubicación/i)).toBeInTheDocument();
  });

  it('al confirmar la firma, solicita la geolocalización y la envía junto con la firma', async () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    await user.click(
      screen.getByRole('button', { name: /continuar a firmar/i }),
    );

    await waitFor(() =>
      expect(signMutate).toHaveBeenCalledWith(
        { geolocation: DEFAULT_COORDS },
        // El segundo argumento es el `onSuccess` que abre el acuse de la firma.
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      ),
    );
    expect(mockedToast).not.toHaveBeenCalled();
  });

  /**
   * La ubicación pasó de opcional a OBLIGATORIA: antes, cualquiera de estos fallos dejaba firmar
   * igual y solo avisaba que la firma iba sin ubicación. Ahora corta el proceso — no se llama a
   * la mutación — y explica el motivo de forma persistente para poder reintentar.
   */
  it.each([
    [
      'el usuario rechaza el permiso',
      () => mockGeolocationError(1),
      /no diste permiso de ubicación|activa el permiso de ubicación/i,
    ],
    [
      'la ubicación no está disponible',
      () => mockGeolocationError(2),
      /no se pudo determinar tu ubicación/i,
    ],
    [
      'se agota el tiempo de espera',
      () => mockGeolocationError(3),
      /se agotó el tiempo de espera/i,
    ],
    [
      'el navegador no soporta geolocalización',
      mockGeolocationUnsupported,
      /tu navegador no permite compartir ubicación/i,
    ],
  ])(
    'si %s: NO firma y explica por qué está bloqueado',
    async (_caso, mockGeo, expectedReason) => {
      mockGeo();
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({ canSign: true, canReject: true }),
        isLoading: false,
        isError: false,
      });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      await user.click(
        screen.getByRole('button', { name: /continuar a firmar/i }),
      );

      await waitFor(() =>
        expect(mockedToast.error).toHaveBeenCalledWith(
          expect.stringMatching(expectedReason),
        ),
      );
      expect(signMutate).not.toHaveBeenCalled();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(expectedReason);
      expect(
        screen.getByRole('button', { name: /reintentar con ubicación/i }),
      ).toBeInTheDocument();
    },
  );

  it('no reutiliza una posición cacheada: cada intento de firma pide una lectura fresca', async () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    await user.click(
      screen.getByRole('button', { name: /continuar a firmar/i }),
    );
    await waitFor(() => expect(signMutate).toHaveBeenCalledTimes(1));

    expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ maximumAge: 0 }),
    );
  });

  it('bug corregido: si el documento requiere verificación y aún no se confirma, oculta "Continuar a firmar" y muestra el flujo de código en su lugar', async () => {
    const requestCodeMutate = jest.fn((_vars, opts) =>
      opts?.onSuccess?.({ emailDelivered: true }),
    );
    mockedUseRequestVerificationCode.mockReturnValue({
      mutate: requestCodeMutate,
      isPending: false,
    });
    const verifyCodeMutate = jest.fn();
    mockedUseVerifyCode.mockReturnValue({
      mutate: verifyCodeMutate,
      isPending: false,
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        requiresVerification: true,
        verificationConfirmed: false,
      }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.queryByRole('button', { name: /continuar a firmar/i }),
    ).not.toBeInTheDocument();

    // Los textos de la tarjeta los define producto (ver historia "Actualizar la tarjeta OTP en
    // Documentos por firmar"): se fijan aquí para que un refactor no los revierta en silencio.
    expect(
      screen.getByText('Autoriza tu firma con código de validación'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Te enviaremos un código para validar tu firma'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /validar mi firma/i }));
    expect(requestCodeMutate).toHaveBeenCalled();

    await user.type(
      screen.getByPlaceholderText(/código de verificación/i),
      '123456',
    );
    await user.click(screen.getByRole('button', { name: /verificar código/i }));

    expect(verifyCodeMutate).toHaveBeenCalledWith('123456', expect.anything());
  });

  it('bug corregido: si el correo del código no se pudo enviar, la pantalla igual avanza al campo del código y avisa que no llegó (antes el 500 dejaba al firmante encerrado)', async () => {
    const requestCodeMutate = jest.fn((_vars, opts) =>
      opts?.onSuccess?.({ emailDelivered: false }),
    );
    mockedUseRequestVerificationCode.mockReturnValue({
      mutate: requestCodeMutate,
      isPending: false,
    });
    mockedUseVerifyCode.mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        requiresVerification: true,
        verificationConfirmed: false,
      }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    await user.click(screen.getByRole('button', { name: /validar mi firma/i }));

    expect(
      screen.getByPlaceholderText(/código de verificación/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/no pudimos enviarte el correo/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /reenviar código/i }),
    ).toBeInTheDocument();
  });

  it('bug corregido: mientras el perfil no ha hidratado, NO se abre el modal "Firma no configurada" (antes bloqueaba la pantalla a quien sí la tenía lista)', () => {
    useAuthStore.setState({ user: null });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        mySignatureType: SignatureType.Simple,
      }),
      isLoading: false,
      isError: false,
    });

    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.queryByRole('dialog', { name: /firma no configurada/i }),
    ).not.toBeInTheDocument();
  });

  it('bug corregido: con la verificación pendiente, el firmante todavía puede rechazar (rechazar es negarse a firmar, no firmar)', async () => {
    mockedUseRequestVerificationCode.mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        requiresVerification: true,
        verificationConfirmed: false,
      }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    // Firmar sigue bloqueado hasta validar el código...
    expect(
      screen.queryByRole('button', { name: /continuar a firmar/i }),
    ).not.toBeInTheDocument();

    // ...pero rechazar está disponible y abre el formulario de motivo.
    await user.click(
      screen.getByRole('button', { name: /rechazar documento/i }),
    );

    expect(
      screen.getByPlaceholderText(/explica detalladamente por qué rechazas/i),
    ).toBeInTheDocument();
  });

  it('sin permiso para rechazar (canReject:false) no se ofrece la acción', () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: false,
        requiresVerification: false,
        verificationConfirmed: false,
      }),
      isLoading: false,
      isError: false,
    });

    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.queryByRole('button', { name: /rechazar documento/i }),
    ).not.toBeInTheDocument();
  });

  it('muestra "Continuar a firmar" directamente cuando la verificación ya fue confirmada', () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        requiresVerification: true,
        verificationConfirmed: true,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.getByRole('button', { name: /continuar a firmar/i }),
    ).toBeInTheDocument();
  });

  it('permite rechazar con un motivo', async () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    await user.click(
      screen.getByRole('button', { name: /rechazar documento/i }),
    );
    await user.type(
      screen.getByPlaceholderText(/explica detalladamente/i),
      'El documento tiene un error',
    );
    await user.click(screen.getByRole('button', { name: /^confirmar rechazo$/i }));

    expect(rejectMutate).toHaveBeenCalledWith('El documento tiene un error');
  });

  it('mantiene abierto el modal de rechazo hasta pulsar Cancelar', async () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    await user.click(screen.getByRole('button', { name: /rechazar documento/i }));
    const dialog = screen.getByRole('dialog', { name: 'Rechazar documento' });
    expect(within(dialog).getByLabelText('Motivo del rechazo')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /close|cerrar/i })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(dialog).toBeVisible();
    const backdrop = document.querySelector('[data-slot="dialog-overlay"]');
    expect(backdrop).not.toBeNull();
    await user.click(backdrop as Element);
    expect(dialog).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rechazar documento' })).not.toBeInTheDocument());
    expect(rejectMutate).not.toHaveBeenCalled();
  });

  it('bug corregido: si el documento requiere firma simple y el usuario no la tiene configurada, deshabilita/atenúa la firma y muestra la leyenda explicativa', () => {
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus:
          SigningCredentialStatus.IdentityVerificationRequired,
      }),
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        mySignatureType: SignatureType.Simple,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.getByText('Configura tu firma simple antes de continuar.'),
    ).toBeInTheDocument();

    const signButton = screen.getByRole('button', {
      name: /^continuar$/i,
      hidden: true,
    });
    expect(signButton).toBeDisabled();
  });

  /**
   * Rechazar no produce ninguna firma, así que no exige la credencial: el backend dejó de
   * pedirla para `POST /signing-workflows/:workflowId/decline`. Cuando sí la exigía, un firmante sin identidad
   * validada no podía firmar —correcto— pero tampoco declinar, y el documento se quedaba
   * esperando para siempre una respuesta que esa persona no podía dar.
   */
  it('sin credencial configurada, rechazar sigue disponible', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus:
          SigningCredentialStatus.IdentityVerificationRequired,
      }),
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        mySignatureType: SignatureType.Simple,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    // Se cierra el diálogo de "Firma no configurada" para llegar a la pantalla.
    await user.keyboard('{Escape}');

    const reject = screen.getByRole('button', {
      name: /rechazar documento/i,
    });

    expect(reject.closest('[inert]')).toBeNull();

    await user.click(reject);

    expect(
      screen.getByPlaceholderText(/explica detalladamente por qué rechazas/i),
    ).toBeInTheDocument();
  });

  it('bug corregido: sin firma configurada, la leyenda incluye un acceso HABILITADO para configurarla — al cerrar el modal la pantalla quedaba sin ninguna acción posible', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus:
          SigningCredentialStatus.IdentityVerificationRequired,
      }),
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        mySignatureType: SignatureType.Simple,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    // Se cierra el diálogo, que es justo lo que dejaba al firmante encerrado.
    await user.keyboard('{Escape}');

    const configure = screen.getByRole('link', {
      name: /configurar mi firma/i,
    });
    expect(configure).toHaveAttribute(
      'href',
      '/dashboard/personal-documents/identity',
    );
    // Fuera del bloque inerte: es la única acción con la que el firmante puede avanzar.
    expect(configure.closest('[inert]')).toBeNull();
  });

  it('bug corregido: al acceder por ruta directa sin firma simple configurada, bloquea el documento con un overlay y despliega un modal de alerta', () => {
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus:
          SigningCredentialStatus.IdentityVerificationRequired,
      }),
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        mySignatureType: SignatureType.Simple,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.getAllByText(
        /tu firma no ha sido configurada\. por favor confígurala para continuar/i,
      ).length,
    ).toBeGreaterThan(0);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /configurar firma/i }),
    ).toHaveAttribute('href', '/dashboard/personal-documents/identity');
  });

  it('no bloquea el documento ni abre el modal de firma cuando el documento no requiere firma simple', () => {
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus:
          SigningCredentialStatus.IdentityVerificationRequired,
      }),
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        mySignatureType: SignatureType.Fiel,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/tu firma no ha sido configurada/i),
    ).not.toBeInTheDocument();
  });

  it('no muestra la leyenda de firma simple cuando el usuario ya la tiene configurada', () => {
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus: SigningCredentialStatus.Configured,
      }),
    });
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: true,
        canReject: true,
        mySignatureType: SignatureType.Simple,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.queryByText(/esta debe estar configurada/i),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled();
  });

  it('muestra un mensaje cuando no es el turno del usuario', () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        canSign: false,
        canReject: false,
        myStatus: ParticipantStatus.Pending,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.getByText(/aún no es tu turno para firmar este documento/i),
    ).toBeInTheDocument();
  });

  it('no muestra "Solicitar cancelación" aunque el backend lo permita', () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        status: DocumentStatus.Completed,
        myRole: ParticipantRole.Creator,
        myStatus: null,
        canRequestCancellation: true,
      }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.queryByRole('button', { name: /solicitar cancelación/i }),
    ).not.toBeInTheDocument();
    expect(requestCancellationMutate).not.toHaveBeenCalled();
  });

  it('permite a un firmante confirmar la cancelación pendiente', async () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({
        status: DocumentStatus.CancellationPending,
        canConfirmCancellation: true,
      }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    await user.click(
      screen.getByRole('button', { name: /confirmar cancelación/i }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: /confirmar cancelación/i }),
    );

    expect(confirmCancellationMutate).toHaveBeenCalled();
  });

  it('bug corregido: pide el secureUrl del archivo por separado del detalle del documento y muestra un loader propio mientras llega', () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    mockedUseDocumentFileUrl.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      isFetching: true,
      refetch: jest.fn(),
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(screen.getByText(/cargando documento/i)).toBeInTheDocument();
    expect(screen.queryByText(/pdf preview/i)).not.toBeInTheDocument();
  });

  it('bug corregido: si falla la obtención del secureUrl del archivo, ofrece un botón para reintentar en vez de quedarse sin explicación', async () => {
    const refetchFileUrl = jest.fn();
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    mockedUseDocumentFileUrl.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      isFetching: false,
      refetch: refetchFileUrl,
    });
    const user = userEvent.setup();
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.getByText(/no se pudo cargar el archivo del documento/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/pdf preview/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(refetchFileUrl).toHaveBeenCalled();
  });

  it('bug corregido: renderiza el PDF con el secureUrl obtenido del endpoint dedicado, no con el del detalle del documento', () => {
    mockedUseDocumentDetail.mockReturnValue({
      data: baseDocument({ canSign: true, canReject: true }),
      isLoading: false,
      isError: false,
    });
    renderWithProviders(<DocumentViewSection documentId="doc-1" />);

    expect(
      screen.getByText('PDF preview: https://minio/file'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/stale-detail-url/i)).not.toBeInTheDocument();
  });

  /**
   * Historia "Mostrar confirmación al firmar un documento": firmar era la acción más consecuente
   * del producto y su único acuse era un toast que se desvanecía mientras la pantalla ya estaba
   * navegando a otra sección. Ahora la confirmación espera a que la lean, y dice cosas distintas
   * según si esta firma cerró el documento o todavía faltan participantes.
   */
  describe('confirmación tras firmar', () => {
    // Las secciones se unificaron: el destino es el listado único, con su recorte en `?view=`.
    const COMPLETED_VIEW = '/dashboard/documents?view=completed';
    const DOCUMENTS_LIST = '/dashboard/documents';

    /** Hace que `signMutate` se comporte como una firma exitosa con el desenlace indicado. */
    function resolveSignatureWith(documentCompleted: boolean) {
      signMutate.mockImplementation(
        (
          _payload: unknown,
          options?: { onSuccess?: (data: unknown) => void },
        ) => options?.onSuccess?.({ id: 'doc-1', documentCompleted }),
      );
    }

    async function sign(documentCompleted: boolean) {
      resolveSignatureWith(documentCompleted);
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({ canSign: true, canReject: true }),
        isLoading: false,
        isError: false,
      });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      await user.click(
        screen.getByRole('button', { name: /continuar a firmar/i }),
      );

      return { user, dialog: await screen.findByRole('dialog') };
    }

    it('con participantes pendientes: confirma la firma y anuncia el aviso posterior', async () => {
      const { dialog } = await sign(false);

      expect(
        within(dialog).getByText(/este documento ha sido firmado por ti/i),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText(
          /te notificaremos cuando el documento se haya completado/i,
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText(
          /podrás consultarlo en la sección de documentos completados cuando todas las firmas hayan sido registradas/i,
        ),
      ).toBeInTheDocument();
    });

    /**
     * El punto de tener dos textos: con firmas pendientes el documento NO está en Completados
     * todavía, y mandar ahí al firmante a buscarlo sería mandarlo a una lista vacía.
     */
    it('con participantes pendientes: NO afirma que el documento ya esté en completados', async () => {
      const { dialog } = await sign(false);

      expect(
        within(dialog).queryByText(
          /^puedes consultarlo en la sección de documentos completados\.$/i,
        ),
      ).not.toBeInTheDocument();
      expect(
        within(dialog).queryByText(/firmado y completado correctamente/i),
      ).not.toBeInTheDocument();
    });

    it('cuando esta firma completa el documento: lo confirma y lo da por disponible en completados', async () => {
      const { dialog } = await sign(true);

      expect(
        within(dialog).getByText(
          /este documento ha sido firmado y completado correctamente/i,
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText(
          /puedes consultarlo en la sección de documentos completados/i,
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).queryByText(/te notificaremos/i),
      ).not.toBeInTheDocument();
    });

    /**
     * Regresión de la historia: antes se navegaba dentro del `onSuccess` de la mutación, así que
     * la vista se desmontaba en el mismo instante en que la firma quedaba registrada y no había
     * dónde dibujar la confirmación.
     */
    it('no navega antes de mostrar la confirmación', async () => {
      await sign(false);

      expect(push).not.toHaveBeenCalled();
      expect(closeActionButton(screen)).toBeInTheDocument();
    });

    it('al cerrar, sigue con el comportamiento normal de la pantalla y vuelve al listado', async () => {
      const { user, dialog } = await sign(false);

      await user.click(closeActionButton(within(dialog)));

      expect(push).toHaveBeenCalledWith(DOCUMENTS_LIST);
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
    });

    it('ofrece ir al listado con el recorte de completados ya aplicado', async () => {
      const { dialog } = await sign(true);

      // Es un enlace real (`<a href>`) con apariencia y rol de botón, igual que el resto de las
      // acciones de navegación del producto: así conserva abrir en otra pestaña y copiar destino.
      const action = within(dialog).getByRole('button', {
        name: /ver documentos completados/i,
      });
      expect(action.tagName).toBe('A');
      expect(action).toHaveAttribute('href', COMPLETED_VIEW);
    });

    it('si la firma falla, no muestra ninguna confirmación', async () => {
      signMutate.mockImplementation(
        (_payload: unknown, options?: { onError?: (error: Error) => void }) =>
          options?.onError?.(new Error('500')),
      );
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({ canSign: true, canReject: true }),
        isLoading: false,
        isError: false,
      });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      await user.click(
        screen.getByRole('button', { name: /continuar a firmar/i }),
      );

      await waitFor(() => expect(signMutate).toHaveBeenCalled());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(push).not.toHaveBeenCalled();
    });
  });

  describe('documento en curso para participantes', () => {
    it('muestra el expediente pendiente para quien participa como testigo, sin inventar evidencia final', () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ status: DocumentStatus.PendingSignature, canSign: false, myRole: ParticipantRole.Witness, myStatus: ParticipantStatus.Notified, participants: [{ id: 's1', userId: 'u1', email: 'ana@example.test', name: 'Ana', role: ParticipantRole.Signer, status: ParticipantStatus.Signed, cancellationReason: null }] }), isLoading: false, isError: false });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.getByText('El proceso de firma aún sigue en curso.')).toBeInTheDocument();
      expect(screen.getByText('Te notificamos sobre este documento.')).toBeInTheDocument();
      expect(screen.getByText('Ana')).toBeVisible();
      expect(screen.getByText('PDF preview: https://minio/file')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Descargar documento' })).toBeInTheDocument();
      expect(screen.queryByText('Todas las partes han firmado. El proceso ha finalizado.')).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Expediente de auditoría' })).not.toBeInTheDocument();
      expect(mockedUsePublicDocument).not.toHaveBeenCalled();
    });

    it('conserva la firma guiada para el firmante que aún puede firmar', () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: true, myRole: ParticipantRole.Signer, myStatus: ParticipantStatus.Pending, mySignatureType: SignatureType.Simple }), isLoading: false, isError: false });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.queryByText('El proceso de firma aún sigue en curso.')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled();
      expect(mockedUsePublicDocument).not.toHaveBeenCalled();
    });

    it.each([SignatureType.Fiel, SignatureType.Simple])('bloquea la vista de firma %s cuando el participante ya firmó', (mySignatureType) => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ status: DocumentStatus.PendingSignature, canSign: false, myRole: ParticipantRole.Signer, myStatus: ParticipantStatus.Signed, mySignatureType }), isLoading: false, isError: false });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.getByText('Tu firma ya quedó registrada. El proceso continúa a la espera de los demás participantes.')).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Progreso de firma' })).not.toBeInTheDocument();
      expect(screen.getByLabelText('Vista previa del documento')).toHaveClass('lg:row-start-2');
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
      expect(screen.getByText('PDF preview: https://minio/file')).toBeInTheDocument();
      expect(screen.queryByText('El proceso de firma aún sigue en curso.')).not.toBeInTheDocument();
    });

    it.each([SignatureType.Fiel, SignatureType.Simple])('bloquea la firma %s cuando aún no es el turno del participante', (mySignatureType) => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: false, myRole: ParticipantRole.Signer, myStatus: ParticipantStatus.Pending, mySignatureType }), isLoading: false, isError: false });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.getByText('Aún no es tu turno para firmar este documento.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
      expect(signMutate).not.toHaveBeenCalled();
    });

    it('muestra la vista final con el aviso correspondiente para documentos rechazados', () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ status: DocumentStatus.Rejected, canSign: false, mySignatureType: SignatureType.Fiel }), isLoading: false, isError: false });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.getByText('Este documento no ha sido completado.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Descargar documento' })).toBeInTheDocument();
      expect(screen.getByText('PDF preview: https://minio/file')).toBeInTheDocument();
      expect(screen.queryByText('Todas las partes han firmado. El proceso ha finalizado.')).not.toBeInTheDocument();
      expect(mockedUsePublicDocument).not.toHaveBeenCalled();
    });

    it('conserva la acción de aprobación para el revisor', () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ status: DocumentStatus.PendingApproval, canSign: false, myRole: ParticipantRole.Reviewer, myStatus: ParticipantStatus.Pending }), isLoading: false, isError: false });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.getByText('El proceso de firma aún sigue en curso.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Aprobar' })).toBeEnabled();
      expect(screen.queryByText('Aún no es tu turno para firmar este documento.')).not.toBeInTheDocument();
    });

    it('no muestra el aviso de proceso pendiente en un documento cancelado', () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ status: DocumentStatus.Cancelled, canSign: false }), isLoading: false, isError: false });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.getByText('Este documento fue cancelado.')).toBeInTheDocument();
      expect(screen.queryByText('El proceso de firma aún sigue en curso.')).not.toBeInTheDocument();
    });
  });

  describe('FIEL con verificación', () => {
    it('solicita la FIEL en el paso dos y verifica el código en el paso tres antes de firmar', async () => {
      const pending = baseDocument({ canSign: true, mySignatureType: SignatureType.Fiel, requiresVerification: true, verificationConfirmed: false });
      mockedUseDocumentDetail.mockReturnValue({ data: pending, isLoading: false, isError: false });
      mockedUseRequestVerificationCode.mockReturnValue({ mutate: jest.fn((_value, options) => options.onSuccess({ emailDelivered: true })), isPending: false });
      const verify = jest.fn((_code, options) => options.onSuccess());
      mockedUseVerifyCode.mockReturnValue({ mutate: verify, isPending: false });
      const user = userEvent.setup();
      let refresh = () => {};
      function Harness() {
        const [, setVersion] = useState(0);
        refresh = () => setVersion((version) => version + 1);
        return <DocumentViewSection documentId="doc-1" />;
      }
      renderWithProviders(<Harness />);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByRole('heading', { name: 'Prepara tu FIEL' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Enviar código' })).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Seleccionar archivo .cer de prueba' }));
      await user.click(screen.getByRole('button', { name: 'Seleccionar archivo .key de prueba' }));
      await user.type(screen.getByLabelText('Contraseña de la llave privada'), 'secreto');
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByRole('heading', { name: 'Verifica el código de seguridad' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Firmar' })).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Volver a mi FIEL' }));
      expect(screen.getByLabelText('Contraseña de la llave privada')).toHaveValue('secreto');
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(screen.getByRole('button', { name: 'Enviar código' }));
      await user.type(screen.getByLabelText('Código de verificación'), '123456');
      await user.click(screen.getByRole('button', { name: 'Verificar código' }));
      expect(verify).toHaveBeenCalledWith('123456', expect.objectContaining({ onSuccess: expect.any(Function) }));
      expect(signMutate).not.toHaveBeenCalled();
      mockedUseDocumentDetail.mockReturnValue({ data: { ...pending, verificationConfirmed: true }, isLoading: false, isError: false });
      act(() => refresh());
      expect(screen.getByRole('heading', { name: 'Confirma tu firma' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Firmar' })).toBeEnabled();
      expect(signMutate).not.toHaveBeenCalled();
    });
  });

  describe('firma simple guiada', () => {
    it('conserva el acuse si el detalle se actualiza a firmado por todos', async () => {
      signMutate.mockImplementation((_payload: unknown, options?: { onSuccess?: (data: unknown) => void }) => options?.onSuccess?.({ id: 'doc-1', documentCompleted: true }));
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: true, mySignatureType: SignatureType.Simple }), isLoading: false, isError: false });
      const user = userEvent.setup();
      let refresh = () => {};
      function Harness() {
        const [, setVersion] = useState(0);
        refresh = () => setVersion((version) => version + 1);
        return <DocumentViewSection documentId="doc-1" />;
      }
      renderWithProviders(<Harness />);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      expect(await screen.findByText(/este documento ha sido firmado y completado correctamente/i)).toBeInTheDocument();
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ status: DocumentStatus.Completed, canSign: false, mySignatureType: SignatureType.Simple }), isLoading: false, isError: false });
      act(() => refresh());
      expect(screen.getByText(/este documento ha sido firmado y completado correctamente/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Descargar documento', hidden: true })).toBeInTheDocument();
    });
    it('indica cómo activar la ubicación cuando se rechaza el permiso', async () => {
      mockGeolocationError(1);
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: true, mySignatureType: SignatureType.Simple }), isLoading: false, isError: false });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      const message = 'Activa el permiso de ubicación para poder firmar e inténtalo de nuevo.';
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(mockedToast.error).toHaveBeenCalledWith(message);
      expect(signMutate).not.toHaveBeenCalled();
    });
    it('valida el código y solo entonces solicita ubicación y firma', async () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: true, mySignatureType: SignatureType.Simple, requiresVerification: true, verificationConfirmed: false }), isLoading: false, isError: false });
      mockedUseRequestVerificationCode.mockReturnValue({ mutate: jest.fn((_value, options) => options.onSuccess({ emailDelivered: true })), isPending: false });
      const verify = jest.fn((_code, options) => options.onSuccess());
      mockedUseVerifyCode.mockReturnValue({ mutate: verify, isPending: false });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(screen.getByRole('button', { name: 'Enviar código' }));
      await user.type(screen.getByLabelText('Código de verificación'), '123456');
      expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      expect(verify).toHaveBeenCalledWith('123456', expect.objectContaining({ onSuccess: expect.any(Function) }));
      await waitFor(() => expect(signMutate).toHaveBeenCalledWith({ geolocation: DEFAULT_COORDS }, expect.objectContaining({ onSuccess: expect.any(Function) })));
    });

    it('no solicita ubicación ni firma si la verificación falla', async () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: true, mySignatureType: SignatureType.Simple, requiresVerification: true, verificationConfirmed: false }), isLoading: false, isError: false });
      mockedUseRequestVerificationCode.mockReturnValue({ mutate: jest.fn((_value, options) => options.onSuccess({ emailDelivered: true })), isPending: false });
      const verify = jest.fn();
      mockedUseVerifyCode.mockReturnValue({ mutate: verify, isPending: false });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(screen.getByRole('button', { name: 'Enviar código' }));
      await user.type(screen.getByLabelText('Código de verificación'), '123456');
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      expect(verify).toHaveBeenCalled();
      expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled();
      expect(signMutate).not.toHaveBeenCalled();
    });
    it('mantiene el documento visible y solicita ubicación al confirmar', async () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: true, canReject: true, mySignatureType: SignatureType.Simple }), isLoading: false, isError: false });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      expect(screen.getByLabelText('Vista previa del documento')).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByLabelText('Vista previa del documento')).toBeVisible();
      expect(signMutate).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      await waitFor(() => expect(signMutate).toHaveBeenCalledWith({ geolocation: DEFAULT_COORDS }, expect.objectContaining({ onSuccess: expect.any(Function) })));
    });

    it('no permite firmar si el documento requiere verificación pendiente', async () => {
      mockedUseDocumentDetail.mockReturnValue({ data: baseDocument({ canSign: true, mySignatureType: SignatureType.Simple, requiresVerification: true, verificationConfirmed: false }), isLoading: false, isError: false });
      const user = userEvent.setup();
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByRole('button', { name: 'Enviar código' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Firmar' })).not.toBeInTheDocument();
      expect(signMutate).not.toHaveBeenCalled();
    });
  });

  describe('firma electrónica avanzada (FIEL)', () => {
    function renderFielDocument() {
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({
          canSign: true,
          canReject: true,
          mySignatureType: SignatureType.Fiel,
        }),
        isLoading: false,
        isError: false,
      });
      return renderWithProviders(<DocumentViewSection documentId="doc-1" />);
    }

    it('muestra el progreso dentro de la tarjeta y mantiene el visor sin duplicar información', () => {
      renderFielDocument();

      const steps = screen.getByRole('group', { name: 'Progreso de firma' });
      const preview = screen.getByLabelText('Vista previa del documento');
      expect(steps).toHaveTextContent('PASO 1 DE 3');
      expect(screen.getByRole('region', { name: 'Firma guiada' })).toContainElement(steps);
      expect(screen.queryByRole('list', { name: 'Progreso de firma' })).not.toBeInTheDocument();
      expect(preview).toHaveClass('lg:col-start-1');
      expect(preview).toHaveClass('lg:row-start-2');
      expect(screen.queryByText('Documento:')).not.toBeInTheDocument();
      expect(screen.queryByText('Tu participación:')).not.toBeInTheDocument();
    });

    it('marca el paso anterior y no muestra el vínculo de firma en el flujo guiado', async () => {
      const user = userEvent.setup();
      renderFielDocument();
      expect(screen.getByRole('group', { name: 'Progreso de firma' })).toHaveTextContent('PASO 1 DE 3');
      expect(screen.queryByRole('button', { name: /copiar enlace/i })).not.toBeInTheDocument();
      expect(screen.getByLabelText('Vista previa del documento')).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByLabelText('Vista previa del documento')).toBeVisible();
      expect(screen.getByRole('complementary')).toHaveClass('lg:col-start-2');
      expect(screen.getByRole('group', { name: 'Progreso de firma' })).toHaveTextContent('PASO 2 DE 3');
      await user.click(screen.getByRole('button', { name: 'Volver a revisar' }));
      expect(screen.getByLabelText('Vista previa del documento')).toBeVisible();
      expect(screen.getByRole('group', { name: 'Progreso de firma' })).toHaveTextContent('PASO 1 DE 3');
    });

    it('mantiene visible el documento en todos los pasos', async () => {
      const user = userEvent.setup();
      renderFielDocument();
      const preview = screen.getByLabelText('Vista previa del documento');
      expect(preview).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(preview).toBeVisible();
      await user.click(screen.getByRole('button', { name: /seleccionar archivo \.cer/i }));
      await user.click(screen.getByRole('button', { name: /seleccionar archivo \.key/i }));
      await user.type(screen.getByLabelText('Contraseña de la llave privada'), 'clave');
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(screen.getByText('Confirma tu firma')).toBeVisible();
      expect(preview).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Volver a mi FIEL' }));
      expect(preview).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Volver a revisar' }));
      expect(preview).toBeVisible();
    });

    async function prepareFiel(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(screen.getByRole('button', { name: /seleccionar archivo \.key/i }));
      await user.click(screen.getByRole('button', { name: /seleccionar archivo \.cer/i }));
      await user.type(screen.getByLabelText('Contraseña de la llave privada'), 'MiContraseña123');
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
    }

    it('presenta primero la revisión del documento y no firma automáticamente', () => {
      renderFielDocument();
      expect(screen.getByRole('heading', { name: 'Revisa el documento' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled();
      expect(screen.queryByRole('button', { name: 'Firmar' })).not.toBeInTheDocument();
      expect(signMutate).not.toHaveBeenCalled();
    });

    it('no firma si no se obtiene la ubicación al confirmar', async () => {
      mockGeolocationError(1);
      const user = userEvent.setup();
      renderFielDocument();
      await prepareFiel(user);
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      await waitFor(() => expect(mockedToast.error).toHaveBeenCalled());
      expect(signMutate).not.toHaveBeenCalled();
    });

    it('envía la FIEL y la ubicación al confirmar la firma', async () => {
      const user = userEvent.setup();
      renderFielDocument();
      await prepareFiel(user);
      expect(signMutate).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      await waitFor(() => expect(signMutate).toHaveBeenCalledWith(
        { geolocation: DEFAULT_COORDS, advancedSignature: { password: 'MiContraseña123', keyFile: expect.any(File), cerFile: expect.any(File) } },
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      ));
    });

    it('muestra el acuse tras registrar la firma', async () => {
      signMutate.mockImplementation((_payload: unknown, options?: { onSuccess?: (data: unknown) => void }) =>
        options?.onSuccess?.({ id: 'doc-1', documentCompleted: true }),
      );
      const user = userEvent.setup();
      renderFielDocument();
      await prepareFiel(user);
      await user.click(screen.getByRole('button', { name: 'Firmar' }));
      expect(await screen.findByText(/este documento ha sido firmado y completado correctamente/i)).toBeInTheDocument();
    });

    it('permite volver a revisar sin firmar', async () => {
      const user = userEvent.setup();
      renderFielDocument();
      await prepareFiel(user);
      await user.click(screen.getByRole('button', { name: 'Volver a mi FIEL' }));
      await user.click(screen.getByRole('button', { name: 'Volver a revisar' }));
      expect(screen.getByRole('heading', { name: 'Revisa el documento' })).toBeInTheDocument();
      expect(signMutate).not.toHaveBeenCalled();
    });
  });

  describe('compartir el enlace público', () => {
    const PUBLIC_URL = `${window.location.origin}/public/documents/doc-1`;

    function renderSignedDocument(status = DocumentStatus.Completed) {
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({ status }),
        isLoading: false,
        isError: false,
      });
      return renderWithProviders(<DocumentViewSection documentId="doc-1" />);
    }

    it('muestra el expediente para un documento firmado por todos', () => {
      renderSignedDocument();
      expect(screen.getByText('Todas las partes han firmado. El proceso ha finalizado.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Descargar documento' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Descargar documento' }).parentElement).toContainElement(screen.getByRole('button', { name: 'Copiar enlace público' }));
      expect(screen.getByText('PDF preview: https://minio/file')).toBeInTheDocument();
      expect(mockedUsePublicDocument).toHaveBeenCalledWith('doc-1', { staleTime: 0 });
    });

    /**
     * Con todas las firmas el expediente es el mismo; lo que cambia es el aviso de la
     * certificación, y en los tres casos dice que todas las partes firmaron.
     */
    it.each([
      [DocumentStatus.CertificationPending, /El documento se encuentra en proceso de certificación/],
      [DocumentStatus.CertificationFailed, /hubo una pausa en la certificación/],
    ])('con %s muestra el expediente y el aviso de la certificación', (status, notice) => {
      renderSignedDocument(status);

      expect(screen.getByText(notice)).toHaveTextContent(/Todas las partes han (firmado|completado su firma)/);
      expect(screen.getByRole('button', { name: 'Descargar documento' })).toBeInTheDocument();
    });

    it('genera la URL de la vista pública del documento y la copia al portapapeles', async () => {
      const user = userEvent.setup();
      renderSignedDocument();

      await user.click(
        screen.getByRole('button', { name: /copiar enlace público/i }),
      );

      await waitFor(() =>
        expect(mockedCopyTextToClipboard).toHaveBeenCalledWith(PUBLIC_URL),
      );
    });

    it('la URL apunta al visor público y no a la ruta autenticada del documento', async () => {
      const user = userEvent.setup();
      renderSignedDocument();

      await user.click(
        screen.getByRole('button', { name: /copiar enlace público/i }),
      );

      await waitFor(() => expect(mockedCopyTextToClipboard).toHaveBeenCalled());
      const [copiedUrl] = mockedCopyTextToClipboard.mock.calls[0];
      expect(copiedUrl).toContain('/public/documents/doc-1');
      expect(copiedUrl).not.toContain('/dashboard');
    });

    it('avisa al usuario que el enlace se copió correctamente', async () => {
      const user = userEvent.setup();
      renderSignedDocument();

      await user.click(
        screen.getByRole('button', { name: /copiar enlace público/i }),
      );

      await waitFor(() =>
        expect(mockedToast.success).toHaveBeenCalledWith('Enlace copiado'),
      );
      expect(
        await screen.findByRole('button', { name: /copiar enlace público/i }),
      ).toBeInTheDocument();
    });

    it('si la copia automática falla, ofrece el enlace para copiarlo manualmente', async () => {
      mockedCopyTextToClipboard.mockResolvedValue(false);
      const user = userEvent.setup();
      renderSignedDocument();

      await user.click(
        screen.getByRole('button', { name: /copiar enlace público/i }),
      );

      const field = await screen.findByLabelText(
        /enlace público del documento/i,
      );
      expect(field).toHaveValue(PUBLIC_URL);
      expect(mockedToast.error).toHaveBeenCalledWith(
        expect.stringMatching(/cópialo manualmente/i),
      );
    });

    it('tras un fallo, reintentar la copia vuelve a intentarlo y confirma si esta vez sí copió', async () => {
      mockedCopyTextToClipboard.mockResolvedValueOnce(false);
      const user = userEvent.setup();
      renderSignedDocument();

      await user.click(
        screen.getByRole('button', { name: /copiar enlace público/i }),
      );
      await screen.findByRole('button', { name: /reintentar copia/i });

      mockedCopyTextToClipboard.mockResolvedValue(true);
      await user.click(
        screen.getByRole('button', { name: /reintentar copia/i }),
      );

      expect(
        await screen.findByRole('button', { name: /copiar enlace público/i }),
      ).toBeInTheDocument();
      // El respaldo manual desaparece al lograrse la copia: ya no hay nada que copiar a mano.
      expect(
        screen.queryByLabelText(/enlace público del documento/i),
      ).not.toBeInTheDocument();
    });

    it('la acción está disponible aunque el documento siga pendiente de firma', () => {
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({
          status: DocumentStatus.PendingSignature,
          canSign: true,
        }),
        isLoading: false,
        isError: false,
      });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      // En el panel de firma la acción va compacta y se rotula distinto.
      expect(
        screen.getByRole('button', { name: /copiar enlace/i }),
      ).toBeInTheDocument();
    });
  });

  /**
   * Historia "Corregir acceso y carga de documentos de todas las organizaciones para usuarios con
   * permiso de lectura": quien no tiene acceso ve por qué, no un "Intenta de nuevo más tarde".
   */
  describe('cuando el detalle no se puede cargar', () => {
    function httpError(status: number) {
      return new AxiosError(
        'Request failed',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        { status, data: {} } as AxiosResponse,
      );
    }

    function detailFailsWith(error: unknown) {
      mockedUseDocumentDetail.mockReturnValue({
        data: undefined,
        isPending: false,
        isLoading: false,
        isError: true,
        error,
      });
    }

    it('con 403 muestra un mensaje de permisos en vez del error genérico', () => {
      detailFailsWith(httpError(403));
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      expect(
        screen.getByText(/no tienes permiso para ver este documento/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/intenta de nuevo más tarde/i),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(/cargando documento/i)).not.toBeInTheDocument();
    });

    it('con 404 dice que el documento no existe', () => {
      detailFailsWith(httpError(404));
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      expect(
        screen.getByText(/el documento no existe o fue eliminado/i),
      ).toBeInTheDocument();
    });

    it('con un fallo del servidor conserva el mensaje de reintentar más tarde', () => {
      detailFailsWith(httpError(500));
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      expect(
        screen.getByText(/no se pudo cargar el documento/i),
      ).toBeInTheDocument();
    });

    it('mientras la consulta está pendiente muestra el cargando, no un error', () => {
      mockedUseDocumentDetail.mockReturnValue({
        data: undefined,
        isPending: true,
        isLoading: false,
        isError: false,
        error: null,
      });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      expect(screen.getByText(/cargando documento/i)).toBeInTheDocument();
      expect(
        screen.queryByText(/no se pudo cargar el documento/i),
      ).not.toBeInTheDocument();
    });
  });

  describe('firma biométrica', () => {
    const startMutate = jest.fn();
    /** Comprobación de identidad previa a Didit; por omisión, identidad verificada. */
    const checkIdentity = jest.fn();

    function biometricSession(
      overrides: Partial<BiometricSignatureSession> = {},
    ): BiometricSignatureSession {
      return {
        attemptId: 'attempt-1',
        status: BiometricSignatureStatus.Pending,
        url: 'https://verify.didit.me/session/abc',
        expiresAt: null,
        reused: false,
        signatureCompleted: false,
        documentCompleted: false,
        ...overrides,
      };
    }

    function renderBiometricSigner(session: BiometricSignatureSession | null) {
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({
          canSign: true,
          canReject: true,
          mySignatureType: SignatureType.BIOMETRIC,
        }),
        isLoading: false,
        isError: false,
      });
      mockedUseBiometricSignature.mockReturnValue({
        data: session,
        isLoading: false,
      });
      return renderWithProviders(<DocumentViewSection documentId="doc-1" />);
    }

    beforeEach(() => {
      startMutate.mockReset();
      mockedUseStartBiometricSignature.mockReturnValue({
        mutate: startMutate,
        isPending: false,
      });
      checkIdentity.mockReset();
      checkIdentity.mockResolvedValue(true);
      mockedUseBiometricIdentityCheck.mockReturnValue(checkIdentity);
    });

    async function tryBiometricSignature(
      user: ReturnType<typeof userEvent.setup>,
    ) {
      await user.click(
        screen.getByRole('button', { name: /firmar con biometría/i }),
      );
    }

    /**
     * Historia "Mostrar componente de Error al intentar firma biométrica sin validación de
     * identidad": el aviso es el `ErrorAlert` de la aplicación, no un toast, y la sesión de Didit
     * no se abre.
     */
    describe('sin identidad verificada', () => {
      beforeEach(() => checkIdentity.mockResolvedValue(false));

      it('muestra el ErrorAlert que pide validar la identidad, sin toast', async () => {
        const user = userEvent.setup();
        renderBiometricSigner(null);
        await user.click(screen.getByRole('button', { name: 'Continuar' }));

        await user.click(screen.getByRole('checkbox', { name: /acepto/i }));
        await tryBiometricSignature(user);

        const alert = (await screen.findByText(/primero necesitas validar tu identidad/i)).closest<HTMLElement>('[role=alert]')!;
        expect(alert).toHaveTextContent('Verifica tu identidad');
        expect(alert).toHaveTextContent(
          /primero necesitas validar tu identidad/i,
        );
        expect(
          within(alert).getByRole('link', { name: /verificar mi identidad/i }),
        ).toHaveAttribute('href', '/dashboard/personal-documents/identity');
        expect(mockedToast.error).not.toHaveBeenCalled();
      });

      it('no pide la ubicación ni inicia la sesión de Didit', async () => {
        const user = userEvent.setup();
        renderBiometricSigner(null);
        await user.click(screen.getByRole('button', { name: 'Continuar' }));

        await user.click(screen.getByRole('checkbox', { name: /acepto/i }));
        await tryBiometricSignature(user);

        await screen.findByText(/primero necesitas validar tu identidad/i);
        expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled();
        expect(startMutate).not.toHaveBeenCalled();
      });

      it('tras validar la identidad, el siguiente intento quita el aviso y sigue con la firma', async () => {
        const user = userEvent.setup();
        renderBiometricSigner(null);
        await user.click(screen.getByRole('button', { name: 'Continuar' }));

        await user.click(screen.getByRole('checkbox', { name: /acepto/i }));
        await tryBiometricSignature(user);
        await screen.findByText(/primero necesitas validar tu identidad/i);

        checkIdentity.mockResolvedValue(true);
        await tryBiometricSignature(user);

        await waitFor(() =>
          expect(startMutate).toHaveBeenCalledWith(DEFAULT_COORDS),
        );
        expect(screen.queryByText(/primero necesitas validar tu identidad/i)).not.toBeInTheDocument();
      });
    });

    it('guía la revisión antes de ofrecer la firma biométrica', async () => {
      const user = userEvent.setup();
      renderBiometricSigner(null);
      expect(screen.getByLabelText('Progreso de firma')).toHaveTextContent('PASO 1 DE 2');
      await user.click(screen.getByRole('button', { name: 'Continuar' }));

      expect(
        screen.getByRole('button', { name: /firmar con biometría/i }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /continuar a firmar/i }),
      ).not.toBeInTheDocument();
      expect(mockedUseBiometricSignature).toHaveBeenCalledWith('doc-1', {
        enabled: true,
      });
    });

    it('a un firmante de firma simple no le muestra la acción ni consulta Didit', () => {
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({
          canSign: true,
          mySignatureType: SignatureType.Simple,
        }),
        isLoading: false,
        isError: false,
      });
      renderWithProviders(<DocumentViewSection documentId="doc-1" />);

      expect(
        screen.queryByRole('button', { name: /firmar con biometría/i }),
      ).not.toBeInTheDocument();
      expect(mockedUseBiometricSignature).toHaveBeenCalledWith('doc-1', {
        enabled: false,
      });
    });

    it('sin consentimiento explícito no se puede iniciar', async () => {
      const user = userEvent.setup();
      renderBiometricSigner(null);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));

      expect(
        screen.getByRole('button', { name: /firmar con biometría/i }),
      ).toBeDisabled();
    });

    it('pide la ubicación y con ella inicia la sesión de Didit', async () => {
      const user = userEvent.setup();
      renderBiometricSigner(null);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));

      await user.click(screen.getByRole('checkbox', { name: /acepto/i }));
      await user.click(
        screen.getByRole('button', { name: /firmar con biometría/i }),
      );

      await waitFor(() =>
        expect(startMutate).toHaveBeenCalledWith(DEFAULT_COORDS),
      );
    });

    it('sin ubicación no abre ninguna sesión', async () => {
      mockGeolocationError(1);
      const user = userEvent.setup();
      renderBiometricSigner(null);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));

      await user.click(screen.getByRole('checkbox', { name: /acepto/i }));
      await user.click(
        screen.getByRole('button', { name: /firmar con biometría/i }),
      );

      expect(await screen.findByText(/no diste permiso de ubicación/i)).toBeInTheDocument();
      expect(startMutate).not.toHaveBeenCalled();
    });

    it('con una sesión abierta (p. ej. tras recargar) muestra el QR sin pedir otra', () => {
      renderBiometricSigner(
        biometricSession({ status: BiometricSignatureStatus.InProgress }),
      );

      expect(screen.getByText(/continúa la validación desde tu celular/i)).toBeInTheDocument();
      expect(
        screen.getByLabelText(/código qr para continuar la verificación/i),
      ).toBeInTheDocument();
      expect(startMutate).not.toHaveBeenCalled();
    });

    it('cuando el backend registra la firma, abre el acuse y vuelve a pedir el detalle', async () => {
      renderBiometricSigner(
        biometricSession({
          status: BiometricSignatureStatus.Approved,
          url: null,
          signatureCompleted: true,
          documentCompleted: true,
        }),
      );

      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent(/documentos completados/i);
    });

    it('no repite el acuse al volver al documento con la misma sesión en caché', async () => {
      mockedUseDocumentDetail.mockReturnValue({
        data: baseDocument({ canSign: true, mySignatureType: SignatureType.BIOMETRIC }),
        isLoading: false,
        isError: false,
      });
      mockedUseBiometricSignature.mockReturnValue({
        data: biometricSession({ status: BiometricSignatureStatus.Approved, signatureCompleted: true }),
        isLoading: false,
      });

      function Reentry() {
        const [visible, setVisible] = useState(true);
        return <><button onClick={() => setVisible(!visible)}>Cambiar vista</button>{visible && <DocumentViewSection documentId="doc-1" />}</>;
      }

      const user = userEvent.setup();
      renderWithProviders(<Reentry />);
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      await user.click(closeActionButton(screen));
      await user.click(screen.getByRole('button', { name: 'Cambiar vista' }));
      await user.click(screen.getByRole('button', { name: 'Cambiar vista' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
