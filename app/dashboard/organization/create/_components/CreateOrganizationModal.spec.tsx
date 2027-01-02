import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import CreateOrganizationModal from './CreateOrganizationModal';

jest.mock('../_hooks/useCreateOrganization', () => ({
  useCreateOrganization: () => ({ mutate: jest.fn(), isPending: false }),
}));

function ModalHarness() {
  const [open, setOpen] = useState(true);
  return <CreateOrganizationModal open={open} onClose={() => setOpen(false)} />;
}

it('permanece abierto con Escape y al pulsar fuera; Cancelar lo cierra', async () => {
  const user = userEvent.setup();
  renderWithProviders(<ModalHarness />);
  expect(screen.getByRole('dialog', { name: 'Crear organización' })).toBeInTheDocument();

  await user.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  const backdrop = document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]');
  expect(backdrop).not.toBeNull();
  await user.click(backdrop!);
  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('se cierra con la X', async () => {
  const user = userEvent.setup();
  renderWithProviders(<ModalHarness />);
  await user.click(screen.getByRole('button', { name: 'Cerrar' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
