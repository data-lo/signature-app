import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SignatureVerificationCard, { type SignatureVerificationProps } from './SignatureVerificationCard';

it('guía el envío y la verificación del código sin afirmar la entrega si falló', async () => {
  const user = userEvent.setup();
  const props: SignatureVerificationProps = {
    codeRequested: false, codeEmailDelivered: null, codeInput: '', isRequestingCode: false,
    isVerifyingCode: false, onCodeInputChange: jest.fn(), onRequestCode: jest.fn(), onVerifyCode: jest.fn(),
  };
  const { rerender } = render(<SignatureVerificationCard {...props} inline />);
  expect(screen.getByText('Para autorizar tu firma, enviaremos un código de seguridad a tu correo electrónico.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(props.onRequestCode).toHaveBeenCalledTimes(1);
  rerender(<SignatureVerificationCard {...props} codeRequested codeEmailDelivered={false} inline />);
  expect(screen.queryByText(/código de seguridad enviado/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Firmar' })).toBeDisabled();
  rerender(<SignatureVerificationCard {...props} codeRequested codeEmailDelivered codeInput="123456" inline />);
  expect(screen.getByText(/código de seguridad enviado/i)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Firmar' }));
  expect(props.onVerifyCode).toHaveBeenCalledTimes(1);
  const resend = screen.getByRole('button', { name: 'Reenviar' });
  expect(resend).toHaveClass('border');
  expect(resend.parentElement).toBe(screen.getByRole('textbox', { name: 'Código de verificación' }).parentElement);
  expect(resend.parentElement).toHaveClass('flex');
});
