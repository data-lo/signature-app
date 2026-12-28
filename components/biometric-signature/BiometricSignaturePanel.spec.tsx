import { translate } from '@/lib/i18n/global-translator';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import { BiometricSignatureStatus } from '@/lib/enums/document';
import type { BiometricSignatureSession } from '@/lib/biometric-signature';
import BiometricSignaturePanel, {
  BIOMETRIC_LINK_EXPIRED_MESSAGE as BIOMETRIC_LINK_EXPIRED_MESSAGE_KEY,
  BIOMETRIC_LINK_RENEWED_MESSAGE as BIOMETRIC_LINK_RENEWED_MESSAGE_KEY,
  BIOMETRIC_VALIDATION_FAILED_MESSAGE as BIOMETRIC_VALIDATION_FAILED_MESSAGE_KEY,
  isLinkExpiredByTime,
  toBiometricSignatureViewKind,
  type BiometricSigningProps,
} from './BiometricSignaturePanel';


const BIOMETRIC_LINK_EXPIRED_MESSAGE = translate(BIOMETRIC_LINK_EXPIRED_MESSAGE_KEY);
const BIOMETRIC_LINK_RENEWED_MESSAGE = translate(BIOMETRIC_LINK_RENEWED_MESSAGE_KEY);
const BIOMETRIC_VALIDATION_FAILED_MESSAGE = translate(BIOMETRIC_VALIDATION_FAILED_MESSAGE_KEY);

function session(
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

function renderPanel(overrides: Partial<BiometricSigningProps> = {}) {
  const props: BiometricSigningProps = {
    session: null,
    isLoading: false,
    geoBlockedReason: null,
    isRequestingLocation: false,
    isStarting: false,
    onStart: jest.fn(),
    verificationScope: 'identity',
    ...overrides,
  };
  render(<BiometricSignaturePanel {...props} />);
  return props;
}

describe('toBiometricSignatureViewKind', () => {
  it.each([
    [null, 'idle'],
    [BiometricSignatureStatus.Pending, 'pending'],
    [BiometricSignatureStatus.InProgress, 'processing'],
    [BiometricSignatureStatus.Approved, 'approved'],
    [BiometricSignatureStatus.Declined, 'declined'],
    [BiometricSignatureStatus.Expired, 'expired'],
    [BiometricSignatureStatus.Failed, 'retry'],
  ])('%s → %s', (status, expected) => {
    expect(
      toBiometricSignatureViewKind(status ? session({ status }) : null),
    ).toBe(expected);
  });

  it('la firma registrada manda sobre el estado del intento', () => {
    expect(
      toBiometricSignatureViewKind(
        session({
          status: BiometricSignatureStatus.Approved,
          signatureCompleted: true,
        }),
      ),
    ).toBe('signed');
  });
});

describe('BiometricSignaturePanel', () => {
  it('sin consentimiento no deja iniciar; con él, sí', async () => {
    const props = renderPanel();
    const button = screen.getByRole('button', {
      name: /firmar con biometría/i,
    });

    expect(button).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: /acepto/i }));
    await userEvent.click(button);

    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it('en el flujo guiado muestra Firmar con el icono de firma', async () => {
    const user = userEvent.setup();
    const onStart = jest.fn();
    render(<BiometricSignaturePanel session={null} isLoading={false} geoBlockedReason={null} isRequestingLocation={false} isStarting={false} onStart={onStart} verificationScope="identity" signatureButton />);
    const button = screen.getByRole('button', { name: 'Firmar' });
    expect(button.querySelector('.lucide-signature')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /acepto/i }));
    await user.click(button);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('explica qué se compara según el tipo de firmante', () => {
    renderPanel({ verificationScope: 'document' });

    expect(
      screen.getByRole('checkbox', { name: /identificación oficial/i }),
    ).toBeInTheDocument();
  });

  it('presenta la ubicación y sus errores con los avisos e iconos estándar', () => {
    renderPanel({ geoBlockedReason: 'no diste permiso de ubicación' });

    const notice = screen.getByText(/pediremos tu ubicación/i).closest('[role="alert"]');
    const error = screen.getByText(/no se puede firmar sin tu ubicación/i).closest('[role="alert"]');
    expect(notice).toHaveAttribute('data-slot', 'alert');
    expect(notice?.querySelector('.lucide-map-pinned')).toBeInTheDocument();
    expect(error).toHaveAttribute('data-slot', 'alert');
    expect(error?.querySelector('.lucide-circle-alert')).toBeInTheDocument();
  });

  it('pendiente: muestra el encabezado de la verificación y el QR de Didit', () => {
    renderPanel({ session: session() });

    expect(screen.queryByText(/paso 1 de 1/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/inicia la validación de identidad/i)).not.toBeInTheDocument();
    expect(
      screen.getByLabelText(/código qr para continuar la verificación/i),
    ).toBeInTheDocument();
    const action = screen.getByRole('link', { name: /iniciar validación/i });
    expect(action).toHaveAttribute('href', 'https://verify.didit.me/session/abc');
    const warning = screen.getByRole('alert');
    expect(warning).toHaveTextContent(/continúa la validación desde tu celular/i);
    expect(warning.querySelector('.lucide-triangle-alert')).toBeInTheDocument();
    expect(warning).not.toContainElement(screen.getByLabelText(/código qr para continuar/i));
    expect(warning).not.toContainElement(action);
    expect(document.querySelector('.lucide-smartphone')).not.toBeInTheDocument();
  });

  it('en proceso sin URL: avisa que la validación sigue en proceso, sin botones', () => {
    renderPanel({
      session: session({
        status: BiometricSignatureStatus.InProgress,
        url: null,
      }),
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      /validación de identidad y prueba de vida está en proceso/i,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('en proceso con la liga vigente: deja volver a abrirla', () => {
    renderPanel({
      session: session({ status: BiometricSignatureStatus.InProgress }),
    });

    expect(screen.getByRole('status')).toHaveTextContent(/está en proceso/i);
    expect(
      screen.getByRole('link', { name: /vuelve a abrir la verificación/i }),
    ).toHaveAttribute('href', 'https://verify.didit.me/session/abc');
  });

  it('aprobada: indica que se está registrando la firma, sin botones', () => {
    renderPanel({
      session: session({
        status: BiometricSignatureStatus.Approved,
        url: null,
      }),
    });

    expect(screen.getByText(/verificación aprobada/i)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('firmada: lo confirma', () => {
    renderPanel({
      session: session({
        status: BiometricSignatureStatus.Approved,
        url: null,
        signatureCompleted: true,
      }),
    });

    expect(screen.getByText(/quedó registrada/i)).toBeInTheDocument();
  });

  it.each([
    [BiometricSignatureStatus.Declined, null, BIOMETRIC_VALIDATION_FAILED_MESSAGE],
    [BiometricSignatureStatus.Failed, null, BIOMETRIC_VALIDATION_FAILED_MESSAGE],
    [BiometricSignatureStatus.Expired, null, /se abandonó/i],
    [
      BiometricSignatureStatus.Expired,
      '2020-01-01T00:00:00.000Z',
      BIOMETRIC_LINK_EXPIRED_MESSAGE,
    ],
  ])('%s (vence %s): explica el motivo y ofrece reintentar', async (status, expiresAt, message) => {
    const props = renderPanel({
      session: session({ status, url: null, expiresAt }),
    });

    const alert = screen.getByText(message).closest('[role="alert"]');
    expect(alert).toHaveAttribute('data-slot', 'alert');
    expect(alert?.querySelector('.lucide-triangle-alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /acepto/i }));
    const retryButton = screen.getByRole('button', { name: 'Reintentar' });
    expect(retryButton.querySelector('.lucide-rotate-ccw')).toBeInTheDocument();
    await userEvent.click(retryButton);
    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it('bloquea el botón mientras obtiene la ubicación', () => {
    renderPanel({ isRequestingLocation: true });

    expect(
      screen.getByRole('button', { name: /obteniendo ubicación/i }),
    ).toBeDisabled();
  });
  describe('liga caducada por tiempo', () => {
    const expiredByTime = session({
      attemptId: 'attempt-1',
      status: BiometricSignatureStatus.Expired,
      url: null,
      expiresAt: '2020-01-01T00:00:00.000Z',
    });

    it('distingue el vencimiento por tiempo del abandono', () => {
      expect(isLinkExpiredByTime(expiredByTime)).toBe(true);
      expect(
        isLinkExpiredByTime(session({ status: BiometricSignatureStatus.Expired })),
      ).toBe(false);
      expect(
        isLinkExpiredByTime(
          session({
            status: BiometricSignatureStatus.Expired,
            expiresAt: '2999-01-01T00:00:00.000Z',
          }),
        ),
      ).toBe(false);
      expect(
        isLinkExpiredByTime(
          session({ expiresAt: '2020-01-01T00:00:00.000Z' }),
        ),
      ).toBe(false);
    });

    it('si caduca la liga que pidió en esta pantalla, genera otra una sola vez y avisa', async () => {
      const onStart = jest.fn();
      const props = (s: BiometricSignatureSession | null): BiometricSigningProps => ({
        session: s,
        isLoading: false,
        geoBlockedReason: null,
        isRequestingLocation: false,
        isStarting: false,
        onStart,
        verificationScope: 'document',
      });
      const { rerender } = render(<BiometricSignaturePanel {...props(null)} />);

      await userEvent.click(screen.getByRole('checkbox', { name: /acepto/i }));
      await userEvent.click(screen.getByRole('button', { name: /firmar con biometría/i }));
      expect(onStart).toHaveBeenCalledTimes(1);

      rerender(<BiometricSignaturePanel {...props(session())} />);
      rerender(<BiometricSignaturePanel {...props(expiredByTime)} />);
      expect(onStart).toHaveBeenCalledTimes(2);

      rerender(
        <BiometricSignaturePanel {...props(session({ attemptId: 'attempt-2' }))} />,
      );
      expect(screen.getByText(BIOMETRIC_LINK_RENEWED_MESSAGE)).toBeInTheDocument();

      // La segunda caducidad ya no se renueva sola: espera un clic.
      rerender(
        <BiometricSignaturePanel
          {...props({ ...expiredByTime, attemptId: 'attempt-2' })}
        />,
      );
      expect(onStart).toHaveBeenCalledTimes(2);
      expect(screen.getByText(BIOMETRIC_LINK_EXPIRED_MESSAGE)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });

    it('si la pantalla se abre con la liga ya caducada, no genera otra sin un clic', async () => {
      const props = renderPanel({ session: expiredByTime });

      await userEvent.click(screen.getByRole('checkbox', { name: /acepto/i }));

      expect(props.onStart).not.toHaveBeenCalled();
      expect(screen.getByText(BIOMETRIC_LINK_EXPIRED_MESSAGE)).toBeInTheDocument();
    });
  });
});
