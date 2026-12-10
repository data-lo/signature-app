import { render, screen } from '@testing-library/react';
import DiditVerificationCard from './DiditVerificationCard';
import { SigningCredentialStatus } from '@/lib/enums/identity';
import type { CurrentIdentityVerification } from '../_requests';

function build(
  status: SigningCredentialStatus,
  verification: CurrentIdentityVerification['verification'] = null,
): CurrentIdentityVerification {
  return {
    verification,
    signingCredentialStatus: status,
    signingCredentialConfigured: status === SigningCredentialStatus.Configured,
    identityVerifiedAt: null,
  } as CurrentIdentityVerification;
}

function renderCard(
  status: SigningCredentialStatus,
  verification: CurrentIdentityVerification['verification'] = null,
) {
  return render(
    <DiditVerificationCard
      data={build(status, verification)}
      onStart={() => {}}
      starting={false}
    />,
  );
}

/**
 * Distribución de la tarjeta de Didit: las acciones se alinean a la derecha.
 *
 * Se afirma sobre las clases porque jsdom no calcula layout. Alcanza para lo que se quiere
 * evitar que las acciones vuelvan a quedar desalineadas entre estados.
 */
describe('DiditVerificationCard · distribución', () => {
  it('alinea el inicio de la verificación a la derecha y muestra su icono', () => {
    renderCard(SigningCredentialStatus.IdentityVerificationRequired);

    const action = screen.getByRole('button', {
      name: /iniciar verificación/i,
    });

    expect(action.parentElement).toHaveClass('flex', 'justify-end');
    expect(action.querySelector('svg')).toHaveClass('lucide-arrow-right');
  });

  it('alinea la acción después de un rechazo a la derecha', () => {
    renderCard(SigningCredentialStatus.IdentityVerificationRetryRequired);

    const action = screen.getByRole('button', { name: /intentar nuevamente/i });

    expect(action.parentElement).toHaveClass('flex', 'justify-end');
  });

  /** La sesión expiró estando el usuario en la pantalla: no queda un QR muerto, sino la acción. */
  it('alinea la acción cuando la sesión expiró a la derecha', () => {
    renderCard(SigningCredentialStatus.IdentityVerificationPending);

    const action = screen.getByRole('button', {
      name: /iniciar nueva verificación/i,
    });

    expect(action.parentElement).toHaveClass('flex', 'justify-end');
  });

  it('muestra los detalles dentro de la card cuando la identidad ya está validada', () => {
    renderCard(SigningCredentialStatus.Configured);

    expect(screen.getByText('Validada el')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Detalles' })).not.toBeInTheDocument();
  });

  /**
   * El QR y sus dos salidas ya venían centrados desde que se creó el panel; se afirma acá
   * también para que la tarjeta tenga una sola regla de composición en todos sus estados.
   */
  it('centra el QR mientras la verificación está en proceso', () => {
    renderCard(SigningCredentialStatus.IdentityVerificationInProgress, {
      url: 'https://verify.didit.me/session/abc',
    } as CurrentIdentityVerification['verification']);

    const qr = screen.getByLabelText(/código qr para continuar/i);

    expect(qr.closest('div')?.parentElement).toHaveClass(
      'flex',
      'justify-center',
    );
    // El QR va centrado; la acción que lo acompaña vive en su propia fila, alineada a la derecha
    // (ver `VerificationQrPanel`), así que no comparte el centrado.
    expect(
      screen.getByRole('link', { name: /abrir verificación/i }).parentElement,
    ).toHaveClass('justify-end');
  });

  /** Título y descripción conservan su alineación: se leen de corrido, no se centran. */
  it('deja el título y la descripción alineados a la izquierda', () => {
    renderCard(SigningCredentialStatus.IdentityVerificationRequired);

    const title = screen.getByText('Valida tu identidad');
    const description = screen.getByText(/verifica tu identidad con tu ine/i);

    expect(title.className).not.toMatch(/text-center|justify-center/);
    expect(description.className).not.toMatch(/text-center|justify-center/);
  });
});
