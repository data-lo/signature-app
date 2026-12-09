import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import { BiometricSignatureStatus } from '@/lib/enums/document';
import type { BiometricSignatureSession } from '@/lib/biometric-signature';
import BiometricSignaturePanel, {
  toBiometricSignatureViewKind,
  type BiometricSigningProps,
} from './BiometricSignaturePanel';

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
    [BiometricSignatureStatus.InProgress, 'capturing'],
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
    expect(warning).toHaveTextContent(/la validación de identidad debe hacerse desde tu celular/i);
    expect(warning.querySelector('.lucide-triangle-alert')).toBeInTheDocument();
    expect(warning).not.toContainElement(screen.getByLabelText(/código qr para continuar/i));
    expect(warning).not.toContainElement(action);
    expect(document.querySelector('.lucide-smartphone')).not.toBeInTheDocument();
  });

  it('en captura sin URL: avisa que espera el resultado', () => {
    renderPanel({
      session: session({
        status: BiometricSignatureStatus.InProgress,
        url: null,
      }),
    });

    expect(screen.getByRole('status')).toHaveTextContent(/esperando el resultado/i);
    expect(screen.getByText(/esperando el resultado/i)).toBeInTheDocument();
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
    [BiometricSignatureStatus.Declined, /fue rechazada/i],
    [BiometricSignatureStatus.Expired, /expiró/i],
    [BiometricSignatureStatus.Failed, /no se pudo completar/i],
  ])('%s: explica el motivo y ofrece reintentar', async (status, message) => {
    const props = renderPanel({ session: session({ status, url: null }) });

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
});
