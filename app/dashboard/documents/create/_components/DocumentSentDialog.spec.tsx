import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import DocumentSentDialog from './DocumentSentDialog';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

beforeEach(() => push.mockClear());

it.each([
  [true, 'Documento enviado a aprobación', /cuando sea aprobado/i],
  [false, 'Documento enviado a firma', /invitación por correo/i],
])('muestra la confirmación correspondiente a requiresApproval=%s', async (requiresApproval, title, description) => {
  const onOpenChange = jest.fn();
  renderWithProviders(<DocumentSentDialog open onOpenChange={onOpenChange} documentId="doc 1" requiresApproval={requiresApproval} />);
  const dialog = screen.getByRole('alertdialog', { name: title });
  expect(within(dialog).getByText(description)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Ir al documento' }));
  expect(push).toHaveBeenCalledWith('/dashboard/documents/doc%201');
});

it('cierra la confirmación para enviar otro documento sin navegar', async () => {
  const onOpenChange = jest.fn();
  renderWithProviders(<DocumentSentDialog open onOpenChange={onOpenChange} documentId="doc-1" requiresApproval={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'Enviar otro documento' }));
  expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  expect(push).not.toHaveBeenCalled();
});

it('permite cerrar la confirmación con la X sin navegar', async () => {
  const onOpenChange = jest.fn();
  renderWithProviders(<DocumentSentDialog open onOpenChange={onOpenChange} documentId="doc-1" requiresApproval={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
  expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  expect(push).not.toHaveBeenCalled();
});
