import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GuidedSimpleSigning from './GuidedSimpleSigning';
import type { SignatureVerificationProps } from './SignatureVerificationCard';

const verification: SignatureVerificationProps = {
  codeRequested: false, codeEmailDelivered: null, codeInput: '', isRequestingCode: false,
  isVerifyingCode: false, onCodeInputChange: jest.fn(), onRequestCode: jest.fn(), onVerifyCode: jest.fn(),
};

function renderFlow({ needsSetup = false, requiresVerification = false } = {}) {
  const onSign = jest.fn();
  const onReject = jest.fn();
  function Harness() {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    return <GuidedSimpleSigning step={step} onStepChange={setStep} fileName="contrato.pdf" documentId="doc-1" needsSetup={needsSetup} requiresVerification={requiresVerification} verification={verification} signing={{ geoBlockedReason: null, isRequestingLocation: false, isSigning: false, isAdvancedSignature: false, onSign }} canReject onReject={onReject} />;
  }
  render(<Harness />);
  return { onSign, onReject };
}

it('solicita confirmación antes de firmar', async () => {
  const user = userEvent.setup();
  const { onSign } = renderFlow();
  expect(screen.getByText('Verifica que todo esté bien antes de firmar; cuando estés listo, continúa.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Firmar' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  expect(screen.getByText(/pediremos tu ubicación/i)).toBeInTheDocument();
  expect(onSign).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Firmar' }).querySelector('.lucide-signature')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Firmar' }));
  expect(onSign).toHaveBeenCalledTimes(1);
});

it('muestra el requisito para configurar la firma antes de continuar', () => {
  renderFlow({ needsSetup: true });
  expect(screen.getByRole('heading', { name: 'Configura tu firma' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Configurar' })).toHaveAttribute('href', '/dashboard/personal-documents/identity?returnTo=%2Fdashboard%2Fdocuments%2Fdoc-1');
  expect(screen.getByRole('button', { name: 'Rechazar' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Continuar' })).not.toBeInTheDocument();
});

it('exige la verificación antes de mostrar la acción Firmar', async () => {
  const user = userEvent.setup();
  renderFlow({ requiresVerification: true });
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  expect(screen.getByRole('button', { name: 'Enviar' })).toBeInTheDocument();
  expect(screen.getByText('Para autorizar tu firma, enviaremos un código de seguridad a tu correo electrónico.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Enviar' }).parentElement).not.toHaveClass('border');
  expect(screen.queryByText('Te enviaremos un código para validar tu firma')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Firmar' })).not.toBeInTheDocument();
});
