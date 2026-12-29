import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GuidedBiometricSigning from './GuidedBiometricSigning';

it('usa Continuar en revisión, Enviar para el código y Volver para regresar', async () => {
  const user = userEvent.setup();
  const requestCode = jest.fn();
  function Flow() {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    return <GuidedBiometricSigning step={step} onStepChange={setStep} fileName="contrato.pdf" identityRequired={false} requiresVerification verification={{ codeRequested: false, codeEmailDelivered: null, codeInput: '', isRequestingCode: false, isVerifyingCode: false, onCodeInputChange: jest.fn(), onRequestCode: requestCode, onVerifyCode: jest.fn() }} canReject onReject={jest.fn()} />;
  }
  render(<Flow />);
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(requestCode).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
});
