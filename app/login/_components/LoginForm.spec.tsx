import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import LoginForm from './login-form';
import { useLogin } from '../_hooks/useLogin';
import { useInvitationPreview } from '@/app/join/_hooks/useInvitationPreview';

jest.mock('../_hooks/useLogin');
jest.mock('@/app/join/_hooks/useInvitationPreview');

const mockedUseLogin = useLogin as jest.Mock;

describe('LoginForm', () => {
  const mutate = jest.fn();

  beforeEach(() => {
    sessionStorage.clear();
    jest.mocked(useInvitationPreview).mockReturnValue({ data: undefined } as ReturnType<typeof useInvitationPreview>);
    mutate.mockReset();
    mockedUseLogin.mockReturnValue({
      mutate,
      isPending: false,
      isError: false,
      error: null,
    });
  });

  it('muestra el aviso de invitación antes del formulario', () => {
    jest.mocked(useInvitationPreview).mockReturnValue({ data: { organizationName: 'Datalo', status: 'PENDING' } } as ReturnType<typeof useInvitationPreview>);
    renderWithProviders(<LoginForm />);
    const field = screen.getByLabelText('Correo electrónico');
    const notice = screen.getByText(/has recibido una invitación de/i).parentElement!;
    expect(notice.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(notice).toHaveClass('bg-muted/50');
  });

  it('muestra errores de validación si se envía vacío', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(
      await screen.findByText(/el correo es obligatorio/i),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('llama a la mutación de login con el correo y contraseña ingresados', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'usuario@correo.com',
    );
    await user.type(screen.getByLabelText(/^contraseña$/i), 'secreto123');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(mutate).toHaveBeenCalledWith({
      email: 'usuario@correo.com',
      password: 'secreto123',
    });
  });

  it('muestra el error de inicio de sesión en una alerta', () => {
    mockedUseLogin.mockReturnValue({
      mutate,
      isPending: false,
      isError: true,
      error: { response: { data: { message: 'Credenciales incorrectas' } } },
    });
    renderWithProviders(<LoginForm />);

    expect(screen.getByRole('alert')).toHaveTextContent('Credenciales incorrectas');
  });

  it('deshabilita el botón mientras la mutación está en curso', () => {
    mockedUseLogin.mockReturnValue({
      mutate,
      isPending: true,
      isError: false,
      error: null,
    });
    renderWithProviders(<LoginForm />);

    expect(
      screen.getByRole('button', { name: /procesando/i }),
    ).toBeDisabled();
  });
});
