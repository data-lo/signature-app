import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, within } from '@/test-utils';
import toast from 'react-hot-toast';
import ShareDocumentDialog from './ShareDocumentDialog';

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

it('muestra y copia el enlace público desde el modal compartido', async () => {
  const user = userEvent.setup();
  const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  renderWithProviders(<ShareDocumentDialog documentId="doc-1" fileName="contrato.pdf" onOpenChange={jest.fn()} />);
  const dialog = screen.getByRole('dialog', { name: 'Compartir documento' });
  expect(within(dialog).getByText('contrato.pdf')).toBeVisible();
  const url = `${window.location.origin}/public/documents/doc-1`;
  expect(within(dialog).getByLabelText('Enlace público del documento')).toHaveValue(url);
  await user.click(within(dialog).getByRole('button', { name: 'Copiar enlace' }));
  expect(writeText).toHaveBeenCalledWith(url);
  expect(toast.success).toHaveBeenCalled();
});

it('conserva el enlace visible si falla la copia', async () => {
  const user = userEvent.setup();
  jest.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
  renderWithProviders(<ShareDocumentDialog documentId="doc-1" onOpenChange={jest.fn()} />);
  const dialog = screen.getByRole('dialog', { name: 'Compartir documento' });
  await user.click(within(dialog).getByRole('button', { name: 'Copiar enlace' }));
  expect(toast.error).toHaveBeenCalled();
  expect(within(dialog).getByLabelText('Enlace público del documento')).toHaveValue(`${window.location.origin}/public/documents/doc-1`);
});
